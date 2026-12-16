import { test, mock, afterEach } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import type { AxiosRequestConfig } from "axios";
import * as sonarr from "../src/sonarr";

afterEach(() => mock.restoreAll());
process.env.SONARR_API_URL = "https://sonarr.test";
process.env.SONARR_API_KEY = "test-key";

test("maps tmdbIds to the seasons that have episode files", async () => {
  const get = mock.method(axios, "get", async (url: string, config: AxiosRequestConfig | undefined) => {
    assert.equal(new URL(url).origin, "https://sonarr.test");
    assert.equal((config?.headers as Record<string, string>)["X-Api-Key"], "test-key");
    assert.equal(config?.maxRedirects, 0);
    return { data: [
      { id: 1, tmdbId: 100, seasons: [
        { seasonNumber: 1, statistics: { episodeFileCount: 10 } },
        { seasonNumber: 2, statistics: { episodeFileCount: 0 } },
        { seasonNumber: 0, statistics: { episodeFileCount: 3 } },
        { seasonNumber: 3 },
      ] },
      { id: 2 }, // no tmdbId → skipped
      { id: 3, tmdbId: 101, seasons: [{ seasonNumber: 1, statistics: { episodeFileCount: 2 } }] },
    ] };
  });
  assert.deepEqual(await sonarr.fetchSonarrSeasonAvailability(), [
    { tmdbId: 100, seasons: [0, 1] },
    { tmdbId: 101, seasons: [1] },
  ]);
  assert.equal(get.mock.callCount(), 1);
});

test("malformed series payloads reject instead of publishing empty availability", async () => {
  mock.method(axios, "get", async () => ({ data: { not: "an array" } }));
  await assert.rejects(sonarr.fetchSonarrSeasonAvailability());
});

test("missing configuration rejects", async () => {
  const key = process.env.SONARR_API_KEY;
  delete process.env.SONARR_API_KEY;
  await assert.rejects(sonarr.fetchSonarrSeasonAvailability());
  process.env.SONARR_API_KEY = key;
});

test("season deletion unmonitors episodes and season flags before deleting files", async () => {
  const calls: string[] = [];
  mock.method(axios, "get", async (url: string, config: AxiosRequestConfig | undefined) => {
    const pathname = new URL(url).pathname;
    if (pathname.endsWith("/series")) {
      calls.push("series");
      return { data: [{ id: 7, tmdbId: 123, seasons: [] }] };
    }
    if (/\/series\/\d+$/.test(pathname)) {
      calls.push("series-detail");
      return { data: { id: 7, tmdbId: 123, seasons: [
        { seasonNumber: 0, monitored: true },
        { seasonNumber: 1, monitored: true },
        { seasonNumber: 2, monitored: true },
        { seasonNumber: 5, monitored: true },
      ] } };
    }
    calls.push(`episodes:${(config?.params as { seriesId: number }).seriesId}`);
    return { data: [
      { id: 11, seasonNumber: 1, episodeFileId: 101 },
      { id: 12, seasonNumber: 1, episodeFileId: null },
      { id: 13, seasonNumber: 2, episodeFileId: 103 },
      { id: 14, seasonNumber: 0, episodeFileId: 104 },
    ] };
  });
  const put = mock.method(axios, "put", async (url: string, data: unknown) => {
    const pathname = new URL(url).pathname;
    if (/\/series\/\d+$/.test(pathname)) {
      const seasons = (data as { seasons: { seasonNumber: number; monitored: boolean }[] }).seasons;
      calls.push(`series-update:${seasons.map((season) => season.monitored).join(",")}`);
    } else {
      calls.push(`unmonitor:${JSON.stringify(data)}`);
    }
    return { status: 202 };
  });
  const del = mock.method(axios, "delete", async (url: string) => {
    calls.push(`delete:${new URL(url).pathname}`);
    return { status: 204 };
  });
  // Only seasons 1 and 2 are deleted; season 0 (specials) is untouched.
  // Every episode of the deleted seasons is unmonitored — including episode
  // 12, which has no file — and the season-level flags for 1 and 2 are
  // cleared (specials and season 5 keep theirs), so Sonarr will not re-grab
  // the season. Only the two existing files (101, 103) produce delete calls.
  assert.equal(await sonarr.deleteSeasonFiles(123, [1, 2]), 2);
  assert.deepEqual(calls, [
    "series",
    "episodes:7",
    'unmonitor:{"episodeIds":[11,12,13],"monitored":false}',
    "series-detail",
    "series-update:true,false,false,true",
    "delete:/api/v3/episodefile/101",
    "delete:/api/v3/episodefile/103",
  ]);
  assert.equal(put.mock.callCount(), 2);
  assert.equal(del.mock.callCount(), 2);
});

test("unknown series deletes nothing; invalid inputs reject", async () => {
  mock.method(axios, "get", async () => ({ data: [] }));
  const put = mock.method(axios, "put", async () => ({ status: 202 }));
  const del = mock.method(axios, "delete", async () => ({ status: 204 }));
  assert.equal(await sonarr.deleteSeasonFiles(999, [1]), 0);
  assert.equal(put.mock.callCount(), 0);
  assert.equal(del.mock.callCount(), 0);
  await assert.rejects(sonarr.deleteSeasonFiles(0, [1]));
  await assert.rejects(sonarr.deleteSeasonFiles(-1, [1]));
  await assert.rejects(sonarr.deleteSeasonFiles(123, []));
  await assert.rejects(sonarr.deleteSeasonFiles(123, [-1]));
});