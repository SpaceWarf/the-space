const { test, mock, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const { normalizeLibrary, validateRecentLimit, fetchLibrary, fetchRecentlyAdded, failureDiagnostic } = require("./jellyfin");

afterEach(() => mock.restoreAll());
const movie = (id, extra = {}) => ({ Id: id, Name: "Arrival", Type: "Movie", LocationType: "FileSystem", ...extra });

test("HTTP failures retain safe status diagnostics without credentials", async () => {
  process.env.JELLYFIN_API_URL = "https://example.test";
  process.env.JELLYFIN_API_KEY = "test-key";
  mock.method(axios, "get", async () => {
    throw new axios.AxiosError("secret-bearing-message", "ERR_BAD_REQUEST", { headers: { Authorization: "test-key" } }, null, { status: 401 });
  });
  await assert.rejects(fetchLibrary(), error => {
    assert.equal(error.message, "Jellyfin HTTP 401.");
    assert.equal(error.cause, undefined);
    assert.equal(JSON.stringify(error).includes("test-key"), false);
    return true;
  });
});

test("missing API URL reports configuration failure without an HTTP request", async () => {
  delete process.env.JELLYFIN_API_URL;
  const get = mock.method(axios, "get", async () => { throw new Error("Unexpected request"); });
  await assert.rejects(fetchLibrary(), { message: "Jellyfin API URL is missing or invalid." });
  assert.equal(get.mock.callCount(), 0);
});
test("diagnostics never include arbitrary errors, URLs or credentials", () => {
  assert.equal(failureDiagnostic(new Error("https://private.test?apikey=secret")), "Upstream request failed");
  assert.equal(failureDiagnostic(new axios.AxiosError("secret", "ERR_BAD_REQUEST", {}, null, { status: 403 })), "HTTP 403");
  assert.equal(failureDiagnostic(new Error("Invalid Jellyfin response.")), "Invalid Jellyfin response.");
});
test("invalid items identify the failing field without exposing metadata", () => {
  for (const [field, raw] of [
    ["Id", { Id: null, Name: "private-title", Type: "Movie" }],
    ["Name", { Id: "private-id", Name: null, Type: "Movie" }],
    ["Type", { Id: "private-id", Name: "private-title", Type: "Unexpected" }],
  ]) {
    assert.throws(() => normalizeLibrary([movie("good"), raw]), error => {
      assert.equal(failureDiagnostic(error), `Invalid Jellyfin item at index 1: ${field}.`);
      assert.equal(error.message.includes("private"), false);
      return true;
    });
  }
});

test("normalizes provider IDs and rejects malformed metadata", () => {
  const [item] = normalizeLibrary([movie("one", { ProviderIds: { Tmdb: "123", Imdb: "tt123", Tvdb: "12abc" } })]);
  assert.equal(item.tmdbId, 123);
  assert.equal(item.imdbId, "tt123");
  assert.equal(item.tvdbId, undefined);
  assert.throws(() => normalizeLibrary([{ Type: "Movie" }]));
  assert.equal(normalizeLibrary([movie("two", { ProviderIds: { Tmdb: "123abc" }, LocationType: "Virtual" })])[0].playable, false);
});

test("series availability uses actual episodes and keeps series IDs", () => {
  const items = normalizeLibrary([
    { Id: "series", Name: "Example", Type: "Series", ProviderIds: { Tmdb: "100" } },
    movie("episode", { Type: "Episode", SeriesId: "series", ParentIndexNumber: 2, ProviderIds: { Tmdb: "200" } }),
    { Id: "empty", Name: "Empty", Type: "Series" },
  ]);
  assert.equal(items[0].playable, true);
  assert.equal(items[0].tmdbId, 100);
  assert.equal(items[1].seasonNumber, 2);
  assert.equal(items[2].playable, false);
});
test("BoxSet collections do not invalidate a movie and episode catalog", () => {
  const items = normalizeLibrary([
    movie("movie"),
    { Id: "collection", Name: "Later Collection", Type: "BoxSet", IsFolder: true, LocationType: "FileSystem" },
    { Id: "series", Name: "Example", Type: "Series" },
    movie("episode", { Type: "Episode", SeriesId: "series" }),
  ]);
  assert.deepEqual(items.map(item => item.kind), ["movie", "series", "episode"]);
  assert.equal(items[1].playable, true);
});

test("bounded recent limits", () => {
  for (const value of [0, -1, 51, 1.5, "50", null]) assert.throws(() => validateRecentLimit(value));
  assert.equal(validateRecentLimit(50), 50);
});

test("paginates actual page sizes and authenticates only through headers", async () => {
  process.env.JELLYFIN_API_URL = "https://example.test/jellyfin/";
  process.env.JELLYFIN_API_KEY = "test-key";
  const calls = [];
  mock.method(axios, "get", async (url, config) => {
    calls.push({ url, config });
    const start = Number(new URL(url).searchParams.get("startIndex"));
    return { data: { Items: start === 0 ? [movie("one")] : [movie("two")], TotalRecordCount: 2 } };
  });
  assert.equal((await fetchLibrary()).length, 2);
  assert.equal(calls.length, 2);
  assert.equal(new URL(calls[1].url).searchParams.get("startIndex"), "1");
  assert.equal(calls[0].config.headers.Authorization, 'MediaBrowser Token="test-key"');
  assert.equal(calls[0].config.maxRedirects, 0);
  assert.equal(calls[0].url.includes("test-key"), false);
  assert.equal(new URL(calls[0].url).pathname, "/jellyfin/Items");
});

test("incomplete pages fail rather than returning partial availability", async () => {
  mock.method(axios, "get", async () => ({ data: { Items: [], TotalRecordCount: 1 } }));
  await assert.rejects(fetchLibrary());
});
test("loads more than one full page", async () => {
  mock.method(axios, "get", async url => {
    const start = Number(new URL(url).searchParams.get("startIndex"));
    return { data: { Items: Array.from({ length: start ? 1 : 500 }, (_, index) => movie(String(start + index))), TotalRecordCount: 501 } };
  });
  assert.equal((await fetchLibrary()).length, 501);
});
test("malformed responses and failed later pages never produce partial catalogs", async () => {
  mock.method(axios, "get", async () => ({ data: { Items: null, TotalRecordCount: 1 } }));
  await assert.rejects(fetchLibrary());
  mock.restoreAll();
  mock.method(axios, "get", async url => {
    if (Number(new URL(url).searchParams.get("startIndex"))) throw new Error("Failed page");
    return { data: { Items: [movie("one")], TotalRecordCount: 2 } };
  });
  await assert.rejects(fetchLibrary());
});
test("empty library is a successful empty result", async () => {
  mock.method(axios, "get", async () => ({ data: { Items: [], TotalRecordCount: 0 } }));
  assert.deepEqual(await fetchLibrary(), []);
});

test("recent movies use server-owned scope and explicit ordering", async () => {
  process.env.JELLYFIN_MOVIES_LIBRARY_ID = "a".repeat(32);
  mock.method(axios, "get", async (url) => {
    const query = new URL(url).searchParams;
    assert.equal(query.get("parentId"), "a".repeat(32));
    assert.equal(query.get("sortOrder"), "Descending");
    assert.equal(query.get("sortBy"), "DateCreated");
    assert.equal(query.get("includeItemTypes"), "Movie");
    return { data: { Items: [movie("new"), movie("old")], TotalRecordCount: 2 } };
  });
  assert.deepEqual((await fetchRecentlyAdded(50)).map(item => item.id), ["new", "old"]);
});
