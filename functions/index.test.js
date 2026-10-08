const { test, mock, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const endpoints = require("./index");
afterEach(() => mock.restoreAll());

test("Jellyfin callables match the deployed second-generation platform and bind the secret", () => {
  for (const name of ["getMediaDataV2", "getJellyfinRecentlyAdded"]) {
    assert.equal(endpoints[name].__endpoint.platform, "gcfv2");
    assert.ok(endpoints[name].__endpoint.secretEnvironmentVariables.some(secret => secret.key === "JELLYFIN_API_KEY"));
  }
});

test("both Jellyfin callables reject unauthenticated access before HTTP", async () => {
  const get = mock.method(axios, "get", async () => { throw new Error("Unexpected HTTP"); });
  for (const name of ["getMediaDataV2", "getJellyfinRecentlyAdded"]) {
    assert.ok(endpoints[name], "callable exists");
    await assert.rejects(endpoints[name].run({ data: {} }), error => error.code === "unauthenticated");
  }
  assert.equal(get.mock.callCount(), 0);
});

test("recent callable rejects credentials and invalid limits", async () => {
  for (const data of [{ limit: 51 }, { limit: 50, apiKey: "bad" }, null]) {
    await assert.rejects(endpoints.getJellyfinRecentlyAdded.run({ data, auth: { uid: "user" } }), error => error.code === "invalid-argument");
  }
});

test("aggregate preserves downloader data when Jellyfin fails", async () => {
  process.env.JELLYFIN_API_URL = "https://jellyfin.test";
  process.env.JELLYFIN_API_KEY = "test-key";
  mock.method(axios, "get", async url => {
    if (url.includes("jellyfin.test")) throw new Error("secret-bearing-error");
    return { data: url.includes("queue") ? { records: [{ id: 1 }] } : [{ id: 2 }] };
  });
  const data = await endpoints.getMediaDataV2.run({ data: { radarrUrl: "https://radarr.test/movie", sonarrUrl: "https://sonarr.test/series", radarrQueueUrl: "https://radarr.test/queue", sonarrQueueUrl: "https://sonarr.test/queue" }, auth: { uid: "user" } });
  assert.deepEqual(data.radarr, [{ id: 2 }]);
  assert.deepEqual(data.sonarrQueue, [{ id: 1 }]);
  assert.equal(data.jellyfin.error, "Jellyfin is unavailable.");
  assert.equal(JSON.stringify(data).includes("secret-bearing-error"), false);
});
test("aggregate rejects client-supplied Jellyfin credentials and unsupported URL schemes", async () => {
  const data = { radarrUrl: "https://radarr.test", sonarrUrl: "https://sonarr.test", radarrQueueUrl: "https://radarr.test/queue", sonarrQueueUrl: "https://sonarr.test/queue" };
  for (const request of [{ ...data, jellyfinUrl: "https://bad.test" }, { ...data, apiKey: "bad" }, { ...data, radarrUrl: "file:///private" }]) {
    await assert.rejects(endpoints.getMediaDataV2.run({ data: request, auth: { uid: "user" } }), error => error.code === "invalid-argument");
  }
});
test("downloader requests retain their existing redirect behavior", async () => {
  mock.method(axios, "get", async (url, config) => {
    if (url.includes("jellyfin.test")) return { data: { Items: [], TotalRecordCount: 0 } };
    assert.notEqual(config.maxRedirects, 0, "downloader redirects must not be disabled");
    return { data: url.includes("queue") ? { records: [{ id: 1 }] } : [{ id: 2 }] };
  });
  const data = await endpoints.getMediaDataV2.run({ data: { radarrUrl: "https://radarr.test/movie", sonarrUrl: "https://sonarr.test/series", radarrQueueUrl: "https://radarr.test/queue", sonarrQueueUrl: "https://sonarr.test/queue" }, auth: { uid: "user" } });
  assert.deepEqual(data.radarr, [{ id: 2 }]);
  assert.deepEqual(data.sonarrQueue, [{ id: 1 }]);
});
