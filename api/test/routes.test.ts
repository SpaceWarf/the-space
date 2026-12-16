import { test, mock, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/index";
import type { ApiDeps } from "../src/index";
import * as mediaRequests from "../src/media-requests";
import type { DeleteMediaInput } from "../src/media-requests";
import { ApiError } from "../src/errors";

afterEach(() => {
  mock.restoreAll();
  delete process.env.SEERR_API_URL;
  delete process.env.SEERR_API_KEY;
  delete process.env.SEERR_WEBHOOK_SECRET;
});

/** Stubs that never hit the network; tests override only what they exercise. */
function fakeDeps(overrides: Partial<ApiDeps> = {}): ApiDeps {
  const deps: ApiDeps = {
    verifyToken: async () => "test-uid",
    fetchMedia: async () => [],
    fetchDetails: async () => ({ title: "Example", year: 2026, media: null, managed: false }),
    requestMedia: async () => ({ outcome: "submitted", media: null }),
    deleteMedia: async () => ({
      filesDeleted: true,
      libraryItemDeleted: false,
      error: null,
    }),
    parseAvailabilityEvent: (body) =>
      mediaRequests.parseAvailabilityEvent(body),
    completeAvailability: async () => {},
    fetchSonarrAvailability: async () => [],
    fetchLetterboxdRss: async () => "<rss></rss>",
    log: { info: () => {}, warn: () => {}, error: () => {} },
  };
  return Object.assign(deps, overrides);
}

describe("API routes", () => {
  test("unauthenticated requests are rejected", async () => {
    const app = await buildServer({ verifyToken: async () => { throw new ApiError("unauthenticated", "Sign in first."); } });
    const response = await app.inject({
      method: "GET",
      url: "/seerr/media",
    });
    assert.equal(response.statusCode, 401);
    const body = response.json();
    assert.equal(body.error.code, "unauthenticated");
  });

  test("DELETE preflights are allowed (@fastify/cors defaults to GET,HEAD,POST)", async () => {
    const app = await buildServer(fakeDeps());
    const response = await app.inject({
      method: "OPTIONS",
      url: "/seerr/media/tv/158756/file",
      headers: {
        origin: "https://the-space.tv",
        "access-control-request-method": "DELETE",
        "access-control-request-headers": "authorization",
      },
    });
    assert.equal(response.statusCode, 204);
    const methods = response.headers["access-control-allow-methods"];
    assert.match(String(methods), /\bDELETE\b/);
    await app.close();
  });

  test("GET /seerr/media returns catalog envelope", async () => {
    const app = await buildServer(
      fakeDeps({
        fetchMedia: async () => [
          {
            mediaType: "movie",
            tmdbId: 123,
            id: 81,
            status: "available",
            requests: [],
            seasons: [],
            downloads: [],
          },
        ],
      }),
    );
    const response = await app.inject({
      method: "GET",
      url: "/seerr/media",
    });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.ok(body.seerr);
    assert.equal(body.seerr.items.length, 1);
    assert.equal(body.seerr.error, null);
  });

  test("webhook accepts valid events without auth", async () => {
    process.env.SEERR_WEBHOOK_SECRET = "secret123";
    let calls = 0;
    const app = await buildServer(
      fakeDeps({ completeAvailability: async () => { calls += 1; } }),
    );
    const response = await app.inject({
      method: "POST",
      url: "/seerr/webhook",
      headers: { "x-webhook-secret": "secret123" },
      payload: { notificationType: "ItemAdded", mediaType: "movie", tmdbId: "123" },
    });
    assert.equal(response.statusCode, 200);
    assert.equal(calls, 1);
  });

  test("webhook rejects invalid secret", async () => {
    process.env.SEERR_WEBHOOK_SECRET = "secret123";
    const app = await buildServer(fakeDeps());
    const response = await app.inject({
      method: "POST",
      url: "/seerr/webhook",
      headers: { "x-webhook-secret": "wrong" },
      payload: { notificationType: "ItemAdded", mediaType: "movie", tmdbId: "123" },
    });
    assert.equal(response.statusCode, 401);
  });

  test("invalid identity params are rejected", async () => {
    const app = await buildServer(fakeDeps());
    const response = await app.inject({
      method: "GET",
      url: "/seerr/media/invalid/123",
    });
    assert.equal(response.statusCode, 400);
    const body = response.json();
    assert.equal(body.error.code, "invalid-argument");
  });

  test("invalid tmdbId params are rejected", async () => {
    const app = await buildServer(fakeDeps());
    const response = await app.inject({
      method: "GET",
      url: "/seerr/media/movie/abc",
    });
    assert.equal(response.statusCode, 400);
  });

  test("Letterboxd route surfaces invalid-username errors", async () => {
    const app = await buildServer(
      fakeDeps({
        fetchLetterboxdRss: async () => {
          throw new ApiError("invalid-argument", "Invalid Letterboxd username.");
        },
      }),
    );
    const response = await app.inject({
      method: "GET",
      url: "/letterboxd/someone/rss",
    });
    assert.equal(response.statusCode, 400);
    const body = response.json();
    assert.equal(body.error.code, "invalid-argument");
  });

  test("GET /sonarr/availability requires auth and returns the season envelope", async () => {
    const app = await buildServer(
      fakeDeps({ fetchSonarrAvailability: async () => [{ tmdbId: 123, seasons: [1, 2] }] }),
    );
    const response = await app.inject({
      method: "GET",
      url: "/sonarr/availability",
    });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.deepEqual(body.sonarr.items, [{ tmdbId: 123, seasons: [1, 2] }]);
    assert.equal(body.sonarr.error, null);
  });

  test("GET /sonarr/availability degrades to an error envelope when Sonarr is down", async () => {
    const app = await buildServer(
      fakeDeps({
        fetchSonarrAvailability: async () => {
          throw new Error("Sonarr is unavailable.");
        },
      }),
    );
    const response = await app.inject({
      method: "GET",
      url: "/sonarr/availability",
    });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.deepEqual(body.sonarr.items, []);
    assert.ok(body.sonarr.error);
  });

  test("DELETE file route parses seasons query params for TV only", async () => {
    const captured: DeleteMediaInput[] = [];
    const app = await buildServer(
      fakeDeps({
        deleteMedia: async (_uid: string, input: DeleteMediaInput) => {
          captured.push(input);
          return { filesDeleted: true, libraryItemDeleted: false, error: null };
        },
      }),
    );
    const scoped = await app.inject({
      method: "DELETE",
      url: "/seerr/media/tv/123/file?purpose=collection&seasons=2,1,2",
    });
    assert.equal(scoped.statusCode, 200);
    assert.deepEqual(captured[0].seasons, [1, 2]);
    const empty = await app.inject({
      method: "DELETE",
      url: "/seerr/media/tv/123/file?purpose=collection&seasons=",
    });
    assert.equal(empty.statusCode, 200);
    assert.equal(captured[1].seasons, undefined);
    const negative = await app.inject({
      method: "DELETE",
      url: "/seerr/media/tv/123/file?purpose=collection&seasons=-1",
    });
    assert.equal(negative.statusCode, 400);
    const movie = await app.inject({
      method: "DELETE",
      url: "/seerr/media/movie/123/file?purpose=collection&seasons=1",
    });
    assert.equal(movie.statusCode, 400);
    const garbage = await app.inject({
      method: "DELETE",
      url: "/seerr/media/tv/123/file?purpose=collection&seasons=one",
    });
    assert.equal(garbage.statusCode, 400);
  });
});