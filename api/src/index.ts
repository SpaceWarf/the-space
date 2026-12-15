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
    "/api/seerr/media",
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
    "/api/seerr/media/:mediaType/:tmdbId",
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
    "/api/seerr/media/:mediaType/:tmdbId/requests",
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
    "/api/seerr/media/:mediaType/:tmdbId/file",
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

  // --- Seerr webhook (no Firebase auth; shared-secret verified) ---
  app.post("/api/seerr/webhook", async (request, reply) => {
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
    "/api/letterboxd/:username/rss",
    { preHandler: authHook(deps) },
    async (request, reply) => {
      const username = (request.params as { username?: string }).username ?? "";
      const data = await deps.fetchLetterboxdRss(username);
      return reply.type("application/rss+xml").send(data);
    },
  );

  return app;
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