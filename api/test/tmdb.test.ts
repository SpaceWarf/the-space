import { test, mock, describe, afterEach, beforeEach } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import type { AxiosRequestConfig } from "axios";
import { buildServer } from "../src/index";
import * as tmdb from "../src/tmdb";
import { ApiError } from "../src/errors";

afterEach(() => {
  mock.restoreAll();
  delete process.env.TMDB_ACCESS_TOKEN;
});

/** The query object Fastify produces for a movie discover request the frontend builds. */
function movieDiscoverQuery(): tmdb.TmdbQuery {
  return {
    page: "2",
    sort_by: "popularity.desc",
    with_genres: "28,12",
    "primary_release_date.gte": "1999-01-01",
    "primary_release_date.lte": "1999-12-31",
    "vote_average.gte": "7",
    "vote_count.gte": "100",
    "with_runtime.gte": "60",
    "with_runtime.lte": "120",
    with_original_language: "en",
    with_cast: "123|456",
    include_adult: "false",
    include_video: "false",
    language: "en-US",
  };
}

function code(err: unknown): string {
  return err instanceof ApiError ? err.code : "(not an ApiError)";
}

describe("tmdb query validators", () => {
  test("movie discover accepts exactly what the frontend sends", () => {
    const params = tmdb.discoverParams(movieDiscoverQuery(), "movie");
    assert.equal(params.page, "2");
    assert.equal(params.sort_by, "popularity.desc");
    assert.equal(params.with_genres, "28,12");
    assert.equal(params["primary_release_date.gte"], "1999-01-01");
    assert.equal(params["primary_release_date.lte"], "1999-12-31");
    assert.equal(params["vote_average.gte"], "7");
    assert.equal(params["vote_count.gte"], "100");
    assert.equal(params["with_runtime.gte"], "60");
    assert.equal(params["with_runtime.lte"], "120");
    assert.equal(params.with_original_language, "en");
    assert.equal(params.with_cast, "123|456");
    assert.equal(params.include_adult, "false");
    assert.equal(params.include_video, "false");
    assert.equal(params.language, "en-US");
  });

  test("with_cast accepts the frontend's pipe-separated actor ids", () => {
    assert.equal(tmdb.discoverParams({ with_cast: "123|456|789" }, "movie").with_cast, "123|456|789");
    assert.equal(tmdb.discoverParams({ with_cast: "123" }, "movie").with_cast, "123");
    assert.throws(() => tmdb.discoverParams({ with_cast: "abc" }, "movie"), (e: unknown) => code(e) === "invalid-argument");
    assert.throws(() => tmdb.discoverParams({ with_cast: "123||456" }, "movie"), (e: unknown) => code(e) === "invalid-argument");
  });

  test("vote_average.gte accepts the whole 1-10 rating filter, including 10", () => {
    assert.equal(tmdb.discoverParams({ "vote_average.gte": "10" }, "movie")["vote_average.gte"], "10");
    assert.equal(tmdb.discoverParams({ "vote_average.gte": "1" }, "movie")["vote_average.gte"], "1");
    assert.throws(() => tmdb.discoverParams({ "vote_average.gte": "11" }, "movie"), (e: unknown) => code(e) === "invalid-argument");
    assert.throws(() => tmdb.discoverParams({ "vote_average.gte": "abc" }, "movie"), (e: unknown) => code(e) === "invalid-argument");
  });

  test("tv discover forwards include_adult and rejects movie-only keys", () => {
    const params = tmdb.discoverParams(
      {
        page: "1",
        sort_by: "vote_average.desc",
        include_adult: "false",
        language: "en-US",
        "vote_count.gte": "50",
        with_genres: "18",
        "first_air_date.gte": "2000-01-01",
        "first_air_date.lte": "2009-12-31",
        "vote_average.gte": "8",
      },
      "tv",
    );
    assert.equal(params.include_adult, "false");
    assert.equal(params["first_air_date.gte"], "2000-01-01");
    assert.equal(params["first_air_date.lte"], "2009-12-31");
    assert.equal("with_runtime" in params, false);
    // Movie-only keys are rejected on the TV route.
    assert.throws(() => tmdb.discoverParams({ "with_runtime.gte": "60" }, "tv"), (e: unknown) => code(e) === "invalid-argument");
    assert.throws(() => tmdb.discoverParams({ include_video: "false" }, "tv"), (e: unknown) => code(e) === "invalid-argument");
    assert.throws(() => tmdb.discoverParams({ with_cast: "123" }, "tv"), (e: unknown) => code(e) === "invalid-argument");
  });

  test("rejects unknown query keys", () => {
    assert.throws(() => tmdb.discoverParams({ evil: "1" }, "movie"), (e: unknown) => code(e) === "invalid-argument");
    assert.throws(() => tmdb.discoverParams({ page: "1", nope: "1" }, "movie"), (e: unknown) => code(e) === "invalid-argument");
    assert.throws(() => tmdb.rejectUnknownQuery({ a: "1", b: "2" }, ["a"]), (e: unknown) => code(e) === "invalid-argument");
    tmdb.rejectUnknownQuery({ a: "1" }, ["a", "b"]); // no throw
  });

  test("rejects malformed discover values", () => {
    const bad: Array<[string, tmdb.TmdbQuery]> = [
      ["sort_by", { sort_by: "INVALID!!" }],
      ["with_genres", { with_genres: "28;12" }],
      ["date gte", { "primary_release_date.gte": "1999/01/01" }],
      ["date lte", { "primary_release_date.lte": "not-a-date" }],
      ["page zero", { page: "0" }],
      ["page over cap", { page: "501" }],
      ["page non-numeric", { page: "abc" }],
      ["page array", { page: ["1", "2"] }],
      ["runtime", { "with_runtime.gte": "6o" }],
      ["language", { with_original_language: "english" }],
      ["include_adult", { include_adult: "yes" }],
      ["include_video", { include_video: "1" }],
    ];
    for (const [label, query] of bad) {
      assert.throws(() => tmdb.discoverParams(query, "movie"), (e: unknown) => code(e) === "invalid-argument", `expected rejection for ${label}`);
    }
  });

  test("page defaults to 1 and validates bounds", () => {
    assert.equal(tmdb.page({}), 1);
    assert.equal(tmdb.page({ page: "5" }), 5);
    assert.equal(tmdb.page({ page: "500" }), 500);
    assert.throws(() => tmdb.page({ page: "0" }), (e: unknown) => code(e) === "invalid-argument");
    assert.throws(() => tmdb.page({ page: "501" }), (e: unknown) => code(e) === "invalid-argument");
  });

  test("requiredQuery trims and rejects blank", () => {
    assert.equal(tmdb.requiredQuery({ query: "  star wars  " }), "star wars");
    assert.throws(() => tmdb.requiredQuery({}), (e: unknown) => code(e) === "invalid-argument");
    assert.throws(() => tmdb.requiredQuery({ query: "   " }), (e: unknown) => code(e) === "invalid-argument");
  });

  test("path param validators", () => {
    assert.equal(tmdb.tmdbIdParam("123"), 123);
    for (const bad of ["0", "-1", "abc", "", undefined, "1.5"])
      assert.throws(() => tmdb.tmdbIdParam(bad), (e: unknown) => code(e) === "invalid-argument");

    assert.equal(tmdb.imdbIdParam("tt0133093"), "tt0133093");
    for (const bad of ["tt12345", "xx0133093", "tt01330933", "", undefined])
      assert.throws(() => tmdb.imdbIdParam(bad), (e: unknown) => code(e) === "invalid-argument");

    assert.equal(tmdb.yearParam({ primary_release_year: "1999" }), "1999");
    assert.equal(tmdb.yearParam({}), undefined);
    for (const bad of ["99", "19991", "abcd", "0"])
      assert.throws(() => tmdb.yearParam({ primary_release_year: bad }), (e: unknown) => code(e) === "invalid-argument");
  });
});

describe("tmdb routes", () => {
  beforeEach(() => {
    process.env.TMDB_ACCESS_TOKEN = "test-token";
  });

  /** A server whose auth hook always succeeds; TMDB routes need no other deps. */
  async function authedApp() {
    return buildServer({ verifyToken: async () => "test-uid" });
  }

  test("GET /tmdb/trending returns TMDB's body using the server token", async () => {
    const body = { page: 1, results: [{ id: 1, media_type: "movie" }], total_pages: 1, total_results: 1 };
    const get = mock.method(axios, "get", async () => ({ data: body }));
    const app = await authedApp();
    const response = await app.inject({ method: "GET", url: "/tmdb/trending" });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), body);
    assert.equal(get.mock.callCount(), 1);
    const [url, config] = get.mock.calls[0].arguments as [string, AxiosRequestConfig];
    assert.match(url, /\/trending\/all\/week$/);
    assert.equal((config.headers as Record<string, string>).Authorization, "Bearer test-token");
    assert.deepEqual(config.params, { language: "en-US" });
  });

  test("GET /tmdb/search/multi forwards query and page", async () => {
    const get = mock.method(axios, "get", async () => ({ data: { page: 1, results: [] } }));
    const app = await authedApp();
    const response = await app.inject({ method: "GET", url: "/tmdb/search/multi?query=star%20wars&page=3" });
    assert.equal(response.statusCode, 200);
    const [, config] = get.mock.calls[0].arguments as [string, AxiosRequestConfig];
    assert.deepEqual(config.params, { query: "star wars", page: "3" });
  });

  test("GET /tmdb/search/movie forwards an optional release year", async () => {
    const get = mock.method(axios, "get", async () => ({ data: { page: 1, results: [] } }));
    const app = await authedApp();
    const response = await app.inject({ method: "GET", url: "/tmdb/search/movie?query=Alien&primary_release_year=1979" });
    assert.equal(response.statusCode, 200);
    const [, config] = get.mock.calls[0].arguments as [string, AxiosRequestConfig];
    assert.deepEqual(config.params, { query: "Alien", page: "1", primary_release_year: "1979" });
  });

  test("GET /tmdb/discover/movie validates and forwards the discover params", async () => {
    const get = mock.method(axios, "get", async () => ({ data: { page: 1, results: [] } }));
    const app = await authedApp();
    const response = await app.inject({
      method: "GET",
      url: "/tmdb/discover/movie?page=2&sort_by=popularity.desc&with_genres=28,12&vote_average.gte=7&vote_count.gte=100&with_cast=123%7C456&include_adult=false&language=en-US",
    });
    assert.equal(response.statusCode, 200);
    const [, config] = get.mock.calls[0].arguments as [string, AxiosRequestConfig];
    assert.deepEqual(config.params, {
      page: "2",
      sort_by: "popularity.desc",
      with_genres: "28,12",
      "vote_average.gte": "7",
      "vote_count.gte": "100",
      with_cast: "123|456",
      include_adult: "false",
      language: "en-US",
    });
  });

  test("GET /tmdb/discover/tv forwards TV params and rejects movie-only keys", async () => {
    const get = mock.method(axios, "get", async () => ({ data: { page: 1, results: [] } }));
    const app = await authedApp();
    const ok = await app.inject({ method: "GET", url: "/tmdb/discover/tv?page=1&sort_by=vote_average.desc&include_adult=false&vote_count.gte=50" });
    assert.equal(ok.statusCode, 200);
    const [, config] = get.mock.calls[0].arguments as [string, AxiosRequestConfig];
    assert.equal((config.params as Record<string, string>).include_adult, "false");
    const bad = await app.inject({ method: "GET", url: "/tmdb/discover/tv?with_runtime.gte=60" });
    assert.equal(bad.statusCode, 400);
    assert.equal(bad.json().error.code, "invalid-argument");
  });

  test("GET /tmdb/movie/:id, /tv/:id and credits forward the id", async () => {
    const get = mock.method(axios, "get", async (url: string) => ({ data: { url } }));
    const app = await authedApp();
    for (const [path, expected] of [
      ["/tmdb/movie/550", /\/movie\/550$/],
      ["/tmdb/tv/1399", /\/tv\/1399$/],
      ["/tmdb/movie/550/credits", /\/movie\/550\/credits$/],
      ["/tmdb/tv/1399/credits", /\/tv\/1399\/credits$/],
    ] as const) {
      const response = await app.inject({ method: "GET", url: path });
      assert.equal(response.statusCode, 200, path);
      const [url] = get.mock.calls.at(-1)!.arguments as [string];
      assert.match(url, expected, path);
    }
    // A non-numeric id is rejected before any upstream call.
    const before = get.mock.callCount();
    const bad = await app.inject({ method: "GET", url: "/tmdb/movie/notanid" });
    assert.equal(bad.statusCode, 400);
    assert.equal(get.mock.callCount(), before);
  });

  test("GET /tmdb/movie/:id/recommendations and /similar page", async () => {
    const get = mock.method(axios, "get", async () => ({ data: { page: 1, results: [] } }));
    const app = await authedApp();
    const rec = await app.inject({ method: "GET", url: "/tmdb/movie/550/recommendations?page=2" });
    assert.equal(rec.statusCode, 200);
    const [, recConfig] = get.mock.calls.at(-1)!.arguments as [string, AxiosRequestConfig];
    assert.deepEqual(recConfig.params, { page: "2" });
    const sim = await app.inject({ method: "GET", url: "/tmdb/movie/550/similar" });
    assert.equal(sim.statusCode, 200);
    const [, simConfig] = get.mock.calls.at(-1)!.arguments as [string, AxiosRequestConfig];
    assert.deepEqual(simConfig.params, { page: "1" });
  });

  test("GET /tmdb/genres/:type and /find/imdb/:imdbId", async () => {
    const get = mock.method(axios, "get", async (url: string) => ({ data: { url } }));
    const app = await authedApp();
    const genres = await app.inject({ method: "GET", url: "/tmdb/genres/movie" });
    assert.equal(genres.statusCode, 200);
    const [genresUrl] = get.mock.calls.at(-1)!.arguments as [string];
    assert.match(genresUrl, /\/genre\/movie\/list$/);
    const badType = await app.inject({ method: "GET", url: "/tmdb/genres/person" });
    assert.equal(badType.statusCode, 400);
    const find = await app.inject({ method: "GET", url: "/tmdb/find/imdb/tt0133093" });
    assert.equal(find.statusCode, 200);
    const [findUrl] = get.mock.calls.at(-1)!.arguments as [string];
    assert.match(findUrl, /\/find\/tt0133093$/);
    const badImdb = await app.inject({ method: "GET", url: "/tmdb/find/imdb/nope" });
    assert.equal(badImdb.statusCode, 400);
  });

  test("missing TMDB token yields the unavailable envelope, never a crash", async () => {
    delete process.env.TMDB_ACCESS_TOKEN;
    mock.method(axios, "get", async () => ({ data: {} }));
    const app = await authedApp();
    const response = await app.inject({ method: "GET", url: "/tmdb/trending" });
    assert.equal(response.statusCode, 503);
    assert.equal(response.json().error.code, "unavailable");
  });

  test("invalid search query yields invalid-argument", async () => {
    const get = mock.method(axios, "get", async () => ({ data: {} }));
    const app = await authedApp();
    const response = await app.inject({ method: "GET", url: "/tmdb/search/multi?page=1" });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, "invalid-argument");
    assert.equal(get.mock.callCount(), 0);
  });

  test("unauthenticated requests are rejected", async () => {
    mock.method(axios, "get", async () => ({ data: {} }));
    const app = await buildServer({
      verifyToken: async () => {
        throw new ApiError("unauthenticated", "Sign in first.");
      },
    });
    const response = await app.inject({ method: "GET", url: "/tmdb/trending" });
    assert.equal(response.statusCode, 401);
    assert.equal(response.json().error.code, "unauthenticated");
  });
});