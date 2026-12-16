import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import type { AxiosRequestConfig } from "axios";
import * as seerr from "../src/seerr";

afterEach(() => mock.restoreAll());
process.env.SEERR_API_URL = "https://seerr.test";
process.env.SEERR_API_KEY = "test-key";

const raw = { id: 81, tmdbId: 123, mediaType: "movie", status: 3, requests: [], seasons: [], downloadStatus: [] };

test("retains validated Jellyfin playback IDs and scan-backed added dates", () => {
  const id = "a".repeat(32);
  const id4k = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const media = seerr.normalizeMedia({ ...raw, jellyfinMediaId: id, jellyfinMediaId4k: id4k, mediaAddedAt: "2026-10-09T12:00:00.000Z" });
  assert.equal(media.jellyfinMediaId, id);
  assert.equal(media.jellyfinMediaId4k, id4k);
  assert.equal(media.mediaAddedAt, "2026-10-09T12:00:00.000Z");
  const missing = seerr.normalizeMedia({ ...raw, jellyfinMediaId: null, jellyfinMediaId4k: null, mediaAddedAt: null });
  assert.equal(missing.jellyfinMediaId, undefined);
  assert.equal(missing.mediaAddedAt, undefined);
  for (const changed of [{ jellyfinMediaId: "https://bad.test" }, { jellyfinMediaId4k: 123 }, { mediaAddedAt: "invalid" }]) {
    assert.throws(() => seerr.normalizeMedia({ ...raw, ...changed }));
  }
});

test("normalizes release statuses without exposing raw entity fields", () => {
  for (const [index, status] of ["unknown", "pending", "processing", "partial", "available", "blocklisted", "deleted"].entries()) {
    assert.equal(seerr.normalizeMedia({ ...raw, status: index + 1 }).status, status);
  }
  assert.equal(seerr.normalizeMedia({ ...raw, downloadStatus: undefined }).downloads, null);
  assert.equal("secret" in seerr.normalizeMedia({ ...raw, secret: "hidden" }), false);
  for (const changed of [{ status: 8 }, { tmdbId: 0 }, { mediaType: "series" }, { downloadStatus: {} }, { requests: [{ id: 1, status: 9 }] }]) {
    assert.throws(() => seerr.normalizeMedia({ ...raw, ...changed }));
  }
});

test("normalizes seasons and active download progress", () => {
  const media = seerr.normalizeMedia({ ...raw, mediaType: "tv", seasons: [{ seasonNumber: 1, status: 4 }],
    requests: [{ id: 9, status: 4 }], downloadStatus: [{ status: "downloading", size: 100, sizeLeft: 50, episode: { seasonNumber: 1, episodeNumber: 2 }, downloadId: "private" }] });
  assert.deepEqual(media.seasons, [{ seasonNumber: 1, status: "partial" }]);
  assert.equal(media.requests[0].status, "failed");
  assert.deepEqual(media.downloads, [{ status: "downloading", size: 100, sizeLeft: 50, seasonNumber: 1, episodeNumber: 2 }]);
});

test("paginates completely with header credentials and no redirects", async () => {
  const get = mock.method(axios, "get", async (url: string, config: AxiosRequestConfig | undefined) => {
    assert.equal(new URL(url).origin, "https://seerr.test");
    assert.equal((config?.headers as Record<string, string>)["X-Api-Key"], "test-key");
    assert.equal(config?.maxRedirects, 0);
    return { data: { pageInfo: { results: 2 }, results: [(config?.params as { skip: number }).skip === 0 ? raw : { ...raw, id: 82, tmdbId: 124 }] } };
  });
  assert.equal((await seerr.fetchMedia()).length, 2);
  assert.equal(get.mock.callCount(), 2);
});

test("rejects partial and repeated pages rather than publishing empty success", async () => {
  mock.method(axios, "get", async () => ({ data: { pageInfo: { results: 2 }, results: [raw] } }));
  await assert.rejects(seerr.fetchMedia());
});

test("valid empty inventory succeeds", async () => {
  mock.method(axios, "get", async () => ({ data: { pageInfo: { results: 0 }, results: [] } }));
  assert.deepEqual(await seerr.fetchMedia(), []);
});

test("requests use defaults and deletion uses internal ID", async () => {
  const post = mock.method(axios, "post", async () => ({ data: {} }));
  await seerr.submitRequest({ mediaType: "tv", tmdbId: 123 });
  assert.deepEqual(post.mock.calls[0].arguments[1], { mediaType: "tv", mediaId: 123, seasons: "all", is4k: false });
  const del = mock.method(axios, "delete", async () => ({ status: 204 }));
  await seerr.deleteMediaFiles(81);
  assert.match(del.mock.calls[0].arguments[0] as string, /\/media\/81\/file$/);
  assert.deepEqual((del.mock.calls[0].arguments[1] as { params: unknown }).params, { is4k: false });
});

test("the Seerr refresh trigger runs both state-refresh jobs with header auth", async () => {
  const post = mock.method(axios, "post", async () => ({ data: {} }));
  await seerr.triggerSeerrRefresh();
  assert.equal(post.mock.callCount(), 2);
  const urls = post.mock.calls.map((call) => call.arguments[0] as string);
  assert.match(urls[0], /\/settings\/jobs\/sonarr-scan\/run$/);
  assert.match(urls[1], /\/settings\/jobs\/availability-sync\/run$/);
  const config = post.mock.calls[0].arguments[2] as AxiosRequestConfig | undefined;
  assert.equal((config?.headers as Record<string, string>)["X-Api-Key"], "test-key");
});

test("details retain managed linkage only internally", async () => {
  mock.method(axios, "get", async () => ({ data: { id: 123, title: "Example", releaseDate: "2026-01-01", mediaInfo: { ...raw, serviceId: 0, externalServiceId: 55 } } }));
  const detail = await seerr.fetchDetails({ mediaType: "movie", tmdbId: 123 });
  assert.equal(detail.managed, true);
  assert.equal(detail.year, 2026);
  assert.equal((detail.media as unknown as Record<string, unknown>).externalServiceId, undefined);
});

test("rejects forged identities and missing configuration", async () => {
  for (const data of [null, { mediaType: "tv", tmdbId: -1 }, { mediaType: "movie", tmdbId: 1, url: "https://bad.test" }]) assert.throws(() => seerr.validateIdentity(data));
  const key = process.env.SEERR_API_KEY;
  delete process.env.SEERR_API_KEY;
  await assert.rejects(seerr.fetchMedia());
  process.env.SEERR_API_KEY = key;
});