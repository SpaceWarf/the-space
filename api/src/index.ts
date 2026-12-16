import Fastify, { type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import admin from "firebase-admin";
import type { Firestore } from "firebase-admin/firestore";
import { ApiError, errorBody } from "./errors.js";
import { verifyAuthHeader } from "./auth.js";
import {
  corsOrigins,
  port as readPort,
  rateLimit as rateLimitConfig,
  webhookSecret,
} from "./config.js";
import * as mediaRequests from "./media-requests.js";
import type { Logger, DeleteMediaInput } from "./media-requests.js";
import * as seerr from "./seerr.js";
import * as tmdb from "./tmdb.js";
import { clients } from "./clients.js";
import type { SonarrSeasonAvailability } from "./sonarr.js";
import { fetchLetterboxdRss as fetchLetterboxdRssImpl } from "./letterboxd.js";
import { webhookBodyDiagnostic } from "./diagnostics.js";

/**
 * The collaborators the route handlers use. Defaults wire in the real
 * implementations; tests override individual seams instead of patching
 * frozen ES module namespaces.
 */
export interface ApiDeps {
  verifyToken: (header: string | string[] | undefined) => Promise<string>;
  fetchMedia: () => Promise<seerr.SeerrMedia[]>;
  fetchDetails: (identity: seerr.MediaIdentity) => Promise<seerr.SeerrDetails>;
  requestMedia: (
    uid: string,
    identity: seerr.MediaIdentity,
    seasons: number[] | undefined,
  ) => Promise<{ outcome: string; media: seerr.SeerrMedia | null }>;
  deleteMedia: (
    uid: string,
    input: DeleteMediaInput,
  ) => Promise<{
    filesDeleted: true;
    libraryItemDeleted: boolean;
    error: string | null;
  }>;
  parseAvailabilityEvent: (body: unknown) => mediaRequests.MediaIdentity | null;
  completeAvailability: (identity: mediaRequests.MediaIdentity) => Promise<void>;
  fetchSonarrAvailability: () => Promise<SonarrSeasonAvailability[]>;
  fetchLetterboxdRss: (username: string) => Promise<string>;
  log: Logger;
}

let firestore: Firestore | undefined;

/**
 * Initializes firebase-admin exactly once. Uses the FIREBASE_SERVICE_ACCOUNT
 * secret (inline JSON or a key-file path) when provided; otherwise falls
 * back to ambient application default credentials.
 */
function initAdmin(): void {
  if (admin.apps.length) return;
  const account = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (!account) {
    admin.initializeApp();
    return;
  }
  const credential = account.startsWith("{")
    ? admin.credential.cert(JSON.parse(account) as admin.ServiceAccount)
    : admin.credential.cert(account);
  admin.initializeApp({ credential });
}

/** Lazily initializes firebase-admin and returns the Firestore handle. */
function getDb(): Firestore {
  if (!firestore) {
    initAdmin();
    firestore = admin.firestore();
  }
  return firestore;
}

/** Builds the default dependency set backed by the real implementations. */
export function defaultDeps(): ApiDeps {
  return {
    verifyToken: (header) =>
      verifyAuthHeader(typeof header === "string" ? header : undefined),
    fetchMedia: () => seerr.fetchMedia(),
    fetchDetails: (identity) => seerr.fetchDetails(identity),
    requestMedia: (uid, identity, seasons) =>
      mediaRequests.requestMedia(getDb(), uid, identity, seasons),
    deleteMedia: (uid, input) => mediaRequests.deleteMedia(getDb(), uid, input),
    parseAvailabilityEvent: (body) =>
      mediaRequests.parseAvailabilityEvent(body),
    completeAvailability: (identity) =>
      mediaRequests.completeAvailability(getDb(), identity, consoleLogger),
    fetchSonarrAvailability: () => clients.fetchSonarrAvailability(),
    fetchLetterboxdRss: (username) => fetchLetterboxdRssImpl(username),
    log: consoleLogger,
  };
}

const consoleLogger: Logger = {
  info: (message, context) => console.log(message, context ?? ""),
  warn: (message, context) => console.warn(message, context ?? ""),
  error: (message, context) => console.error(message, context ?? ""),
};

/** Builds the Fastify instance with all routes registered (exported for tests). */
export async function buildServer(
  overrides: Partial<ApiDeps> = {},
): Promise<FastifyInstance> {
  const deps: ApiDeps = { ...defaultDeps(), ...overrides };
  const app = Fastify({ logger: false });

  await app.register(cors, {
    origin: corsOrigins().length > 0 ? corsOrigins() : true,
    // @fastify/cors defaults to GET,HEAD,POST only; the API also serves
    // DELETE (and friends), whose browser preflights must be allowed.
    methods: ["GET", "HEAD", "POST", "PUT", "DELETE", "PATCH"],
  });
  await app.register(rateLimit, rateLimitConfig());

  // Error envelope: every failure becomes { error: { code, message } }.
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ApiError) {
      return reply.status(error.status).send(errorBody(error));
    }
    const message = error instanceof Error ? error.message : "Request failed.";
    return reply
      .status(400)
      .send(errorBody(new ApiError("invalid-argument", message)));
  });

  // --- Seerr routes (auth required) ---
  app.get(
    "/seerr/media",
    { preHandler: authHook(deps) },
    async (_request, reply) => {
      const catalog = await deps
        .fetchMedia()
        .then((items) => ({ items, error: null }))
        .catch(() => ({
          items: [],
          error: "Seerr is unavailable. Media data may be stale.",
        }));
      return reply.send({ seerr: catalog });
    },
  );

  app.get(
    "/seerr/media/:mediaType/:tmdbId",
    { preHandler: authHook(deps) },
    async (request, reply) => {
      const identity = parseIdentityParams(request.params as IdentityParams);
      const detail = await deps.fetchDetails(identity).catch(() => null);
      if (!detail) throw new ApiError("unavailable", "Seerr is unavailable.");
      return reply.send({
        mediaType: detail.media?.mediaType ?? identity.mediaType,
        tmdbId: detail.media?.tmdbId ?? identity.tmdbId,
        title: detail.title,
        year: detail.year,
        managed: detail.managed,
        status: detail.media?.status ?? null,
      });
    },
  );

  app.post(
    "/seerr/media/:mediaType/:tmdbId/requests",
    { preHandler: authHook(deps) },
    async (request, reply) => {
      const uid = await deps.verifyToken(request.headers.authorization);
      const identity = parseIdentityParams(request.params as IdentityParams);
      const seasons = parseSeasons(request.body);
      try {
        const result = await deps.requestMedia(uid, identity, seasons);
        return reply.send(result);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(
          "unavailable",
          "Seerr is unavailable. Refresh before retrying.",
        );
      }
    },
  );

  app.delete(
    "/seerr/media/:mediaType/:tmdbId/file",
    { preHandler: authHook(deps) },
    async (request, reply) => {
      const uid = await deps.verifyToken(request.headers.authorization);
      const identity = parseIdentityParams(request.params as IdentityParams);
      const input = parseDeleteInput(request.query as DeleteQuery, identity);
      try {
        const result = await deps.deleteMedia(uid, input);
        return reply.send(result);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(
          "unavailable",
          "Unable to delete downloaded media. Refresh before retrying.",
        );
      }
    },
  );

  // --- Sonarr routes (auth required) ---
  app.get(
    "/sonarr/availability",
    { preHandler: authHook(deps) },
    async (_request, reply) => {
      const availability = await deps
        .fetchSonarrAvailability()
        .then((items) => ({ items, error: null }))
        .catch(() => ({
          items: [],
          error: "Sonarr is unavailable. Season availability may be stale.",
        }));
      return reply.send({ sonarr: availability });
    },
  );

  // --- Seerr webhook (no Firebase auth; shared-secret verified) ---
  app.post("/seerr/webhook", async (request, reply) => {
    const secret = webhookSecret();
    if (secret) {
      const headerSecret = request.headers["x-webhook-secret"];
      if (headerSecret !== secret) {
        deps.log.warn("Availability webhook rejected", {
          reason: "invalid_secret",
        });
        throw new ApiError("unauthenticated", "Invalid webhook secret.");
      }
    }
    deps.log.info("Availability webhook received");

    let identity: mediaRequests.MediaIdentity | null;
    try {
      identity = deps.parseAvailabilityEvent(request.body);
    } catch {
      deps.log.warn("Availability webhook rejected", {
        reason: "invalid_payload",
        contentType: request.headers["content-type"] ?? null,
        ...webhookBodyDiagnostic(request.body),
      });
      throw new ApiError("invalid-argument", "Invalid event.");
    }
    if (!identity) {
      deps.log.info("Availability webhook ignored", {
        reason: "unsupported_event_or_item_type",
        contentType: request.headers["content-type"] ?? null,
        ...webhookBodyDiagnostic(request.body),
      });
      return reply.send({ message: "Event acknowledged." });
    }

    try {
      deps.log.info("Availability webhook accepted", identity);
      await deps.completeAvailability(identity);
      deps.log.info("Availability webhook completed", identity);
      return reply.send({ message: "Availability processed." });
    } catch {
      // Log the identity only — never the raw error or credentials.
      deps.log.error("Availability webhook processing failed", identity);
      throw new ApiError(
        "unavailable",
        "Availability processing failed. Retry later.",
      );
    }
  });

  // --- Letterboxd RSS proxy (auth required) ---
  app.get(
    "/letterboxd/:username/rss",
    { preHandler: authHook(deps) },
    async (request, reply) => {
      const username = (request.params as { username?: string }).username ?? "";
      const data = await deps.fetchLetterboxdRss(username);
      return reply.type("application/rss+xml").send(data);
    },
  );

  // --- TMDB proxy routes (auth required; token stays server-side) ---
  registerTmdbRoutes(app, deps);

  return app;
}

/**
 * Registers the TMDB proxy route group. Every route validates its query
 * parameters strictly (unknown keys rejected), forwards to TMDB with the
 * server-side token, and returns TMDB's JSON body unchanged. Upstream
 * failures surface as the shared `unavailable` envelope.
 */
function registerTmdbRoutes(app: FastifyInstance, deps: ApiDeps): void {
  const guard = { preHandler: authHook(deps) };

  app.get(
    "/tmdb/trending",
    guard,
    async (_request, reply) =>
      reply.send(await tmdb.tmdbGet("/trending/all/week", { language: "en-US" })),
  );

  app.get(
    "/tmdb/search/multi",
    guard,
    async (request, reply) => {
      const query = request.query as tmdb.TmdbQuery;
      tmdb.rejectUnknownQuery(query, ["query", "page"]);
      return reply.send(
        await tmdb.tmdbGet("/search/multi", {
          query: tmdb.requiredQuery(query),
          page: String(tmdb.page(query)),
        }),
      );
    },
  );

  app.get(
    "/tmdb/search/movie",
    guard,
    async (request, reply) => {
      const query = request.query as tmdb.TmdbQuery;
      tmdb.rejectUnknownQuery(query, ["query", "page", "primary_release_year"]);
      const params: Record<string, string> = {
        query: tmdb.requiredQuery(query),
        page: String(tmdb.page(query)),
      };
      const year = tmdb.yearParam(query);
      if (year !== undefined) params.primary_release_year = year;
      return reply.send(await tmdb.tmdbGet("/search/movie", params));
    },
  );

  app.get(
    "/tmdb/search/person",
    guard,
    async (request, reply) => {
      const query = request.query as tmdb.TmdbQuery;
      tmdb.rejectUnknownQuery(query, ["query", "page"]);
      return reply.send(
        await tmdb.tmdbGet("/search/person", {
          query: tmdb.requiredQuery(query),
          page: String(tmdb.page(query)),
        }),
      );
    },
  );

  app.get(
    "/tmdb/discover/movie",
    guard,
    async (request, reply) =>
      reply.send(
        await tmdb.tmdbGet(
          "/discover/movie",
          tmdb.discoverParams(request.query as tmdb.TmdbQuery, "movie"),
        ),
      ),
  );

  app.get(
    "/tmdb/discover/tv",
    guard,
    async (request, reply) =>
      reply.send(
        await tmdb.tmdbGet(
          "/discover/tv",
          tmdb.discoverParams(request.query as tmdb.TmdbQuery, "tv"),
        ),
      ),
  );

  app.get(
    "/tmdb/movie/:tmdbId",
    guard,
    async (request, reply) => {
      const id = tmdb.tmdbIdParam((request.params as { tmdbId?: string }).tmdbId);
      return reply.send(await tmdb.tmdbGet(`/movie/${id}`, {}));
    },
  );

  app.get(
    "/tmdb/tv/:tmdbId",
    guard,
    async (request, reply) => {
      const id = tmdb.tmdbIdParam((request.params as { tmdbId?: string }).tmdbId);
      return reply.send(await tmdb.tmdbGet(`/tv/${id}`, {}));
    },
  );

  app.get(
    "/tmdb/movie/:tmdbId/credits",
    guard,
    async (request, reply) => {
      const id = tmdb.tmdbIdParam((request.params as { tmdbId?: string }).tmdbId);
      return reply.send(await tmdb.tmdbGet(`/movie/${id}/credits`, {}));
    },
  );

  app.get(
    "/tmdb/tv/:tmdbId/credits",
    guard,
    async (request, reply) => {
      const id = tmdb.tmdbIdParam((request.params as { tmdbId?: string }).tmdbId);
      return reply.send(await tmdb.tmdbGet(`/tv/${id}/credits`, {}));
    },
  );

  app.get(
    "/tmdb/movie/:tmdbId/recommendations",
    guard,
    async (request, reply) => {
      const id = tmdb.tmdbIdParam((request.params as { tmdbId?: string }).tmdbId);
      return reply.send(
        await tmdb.tmdbGet(`/movie/${id}/recommendations`, {
          page: String(tmdb.page(request.query as tmdb.TmdbQuery)),
        }),
      );
    },
  );

  app.get(
    "/tmdb/movie/:tmdbId/similar",
    guard,
    async (request, reply) => {
      const id = tmdb.tmdbIdParam((request.params as { tmdbId?: string }).tmdbId);
      return reply.send(
        await tmdb.tmdbGet(`/movie/${id}/similar`, {
          page: String(tmdb.page(request.query as tmdb.TmdbQuery)),
        }),
      );
    },
  );

  app.get(
    "/tmdb/genres/:type",
    guard,
    async (request, reply) => {
      const type = (request.params as { type?: string }).type;
      if (type !== "movie" && type !== "tv")
        throw new ApiError("invalid-argument", "Invalid genre type.");
      return reply.send(await tmdb.tmdbGet(`/genre/${type}/list`, { language: "en-US" }));
    },
  );

  app.get(
    "/tmdb/find/imdb/:imdbId",
    guard,
    async (request, reply) => {
      const imdbId = tmdb.imdbIdParam(
        (request.params as { imdbId?: string }).imdbId,
      );
      return reply.send(
        await tmdb.tmdbGet(`/find/${imdbId}`, { external_source: "imdb_id" }),
      );
    },
  );
}

/** Builds the preHandler hook that verifies the Firebase ID token. */
function authHook(deps: ApiDeps) {
  return async (request: {
    headers: Record<string, string | string[] | undefined>;
  }): Promise<void> => {
    await deps.verifyToken(request.headers.authorization);
  };
}

interface IdentityParams {
  mediaType?: string;
  tmdbId?: string;
}

function parseIdentityParams(params: IdentityParams): seerr.MediaIdentity {
  const mediaType = params.mediaType;
  const tmdbId = params.tmdbId;
  if (!["movie", "tv"].includes(mediaType ?? ""))
    throw new ApiError("invalid-argument", "Invalid media identity.");
  const id = Number(tmdbId);
  if (!Number.isSafeInteger(id) || id <= 0)
    throw new ApiError("invalid-argument", "Invalid media identity.");
  return { mediaType: mediaType as "movie" | "tv", tmdbId: id };
}

/**
 * Validates the optional request body: `{}` or `{ seasons: number[] }`.
 * Mirrors the callables' strict shape checks (no unknown keys).
 */
function parseSeasons(body: unknown): number[] | undefined {
  if (body === undefined || body === null) return undefined;
  if (
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.keys(body as object).some((key) => key !== "seasons")
  )
    throw new ApiError("invalid-argument", "Invalid request body.");
  const seasons = (body as { seasons?: unknown }).seasons;
  if (seasons === undefined) return undefined;
  if (!Array.isArray(seasons))
    throw new ApiError("invalid-argument", "Invalid season list.");
  return seasons.map((value) => {
    if (!Number.isSafeInteger(value) || (value as number) < 0)
      throw new ApiError("invalid-argument", "Invalid season number.");
    return value as number;
  });
}

interface DeleteQuery {
  purpose?: string;
  libraryItemId?: string;
  removeLibraryItem?: string;
  seasons?: string;
}

/**
 * Parses the optional comma-separated `seasons` query param into a sorted,
 * de-duplicated list. Seasons only apply to TV deletions; anything else is
 * rejected before any database work happens.
 */
function parseSeasonsQuery(value: string): number[] | undefined {
  if (!value.trim()) return undefined;
  const seasons = new Set<number>();
  for (const part of value.split(",")) {
    if (!/^\d+$/.test(part))
      throw new ApiError("invalid-argument", "Invalid season list.");
    const season = Number(part);
    if (!Number.isSafeInteger(season))
      throw new ApiError("invalid-argument", "Invalid season number.");
    seasons.add(season);
  }
  return [...seasons].sort((a, b) => a - b);
}

function parseDeleteInput(
  query: DeleteQuery,
  identity: seerr.MediaIdentity,
): DeleteMediaInput {
  const input: DeleteMediaInput = {
    mediaType: identity.mediaType,
    tmdbId: identity.tmdbId,
    purpose: query.purpose as DeleteMediaInput["purpose"],
  };
  if (query.libraryItemId !== undefined)
    input.libraryItemId = query.libraryItemId;
  if (query.removeLibraryItem !== undefined)
    input.removeLibraryItem = query.removeLibraryItem === "true";
  if (query.seasons !== undefined) {
    if (identity.mediaType !== "tv")
      throw new ApiError("invalid-argument", "Seasons apply to TV deletions only.");
    const seasons = parseSeasonsQuery(query.seasons);
    if (seasons !== undefined) input.seasons = seasons;
  }
  return input;
}

// Start the server when run directly.
if (process.argv[1] && /index\.(ts|js)$/.test(process.argv[1])) {
  initAdmin(); // verifyIdToken needs an initialized app before the first request
  const app = await buildServer();
  app
    .listen({ port: readPort(), host: "0.0.0.0" })
    .then(() => console.log(`API listening on port ${readPort()}`))
    .catch((error) => {
      console.error("Failed to start API:", error);
      process.exit(1);
    });
}