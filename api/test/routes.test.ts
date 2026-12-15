import { test, mock, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { buildServer } from "../src/index";
import type { ApiDeps } from "../src/index";
import * as mediaRequests from "../src/media-requests";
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
      url: "/api/seerr/media",
    });
    assert.equal(response.statusCode, 401);
    const body = response.json();
    assert.equal(body.error.code, "unauthenticated");
  });

  test("GET /api/seerr/media returns catalog envelope", async () => {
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
      url: "/api/seerr/media",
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
      url: "/api/seerr/webhook",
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
      url: "/api/seerr/webhook",
      headers: { "x-webhook-secret": "wrong" },
      payload: { notificationType: "ItemAdded", mediaType: "movie", tmdbId: "123" },
    });
    assert.equal(response.statusCode, 401);
  });

  test("invalid identity params are rejected", async () => {
    const app = await buildServer(fakeDeps());
    const response = await app.inject({
      method: "GET",
      url: "/api/seerr/media/invalid/123",
    });
    assert.equal(response.statusCode, 400);
    const body = response.json();
    assert.equal(body.error.code, "invalid-argument");
  });

  test("invalid tmdbId params are rejected", async () => {
    const app = await buildServer(fakeDeps());
    const response = await app.inject({
      method: "GET",
      url: "/api/seerr/media/movie/abc",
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
      url: "/api/letterboxd/someone/rss",
    });
    assert.equal(response.statusCode, 400);
    const body = response.json();
    assert.equal(body.error.code, "invalid-argument");
  });
});