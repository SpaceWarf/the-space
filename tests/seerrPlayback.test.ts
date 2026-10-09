import { expect, test } from "vitest";
import type { SeerrMedia } from "../src/state/seerr";
import { getSeerrPlaybackId, getRecentlyAddedMovies } from "../src/utils/seerrPlayback";

const movie: SeerrMedia = { id: 1, mediaType: "movie", tmdbId: 10, status: "available", requests: [], downloads: [], seasons: [], jellyfinMediaId: "a".repeat(32), mediaAddedAt: "2026-10-08T00:00:00Z" };
test("playback matches typed identities, prefers standard IDs and falls back to 4K", (): void => {
  expect(getSeerrPlaybackId(movie, [movie])).toBe(movie.jellyfinMediaId);
  expect(getSeerrPlaybackId({ ...movie, mediaType: "tv" }, [movie])).toBeUndefined();
  expect(getSeerrPlaybackId(movie, [{ ...movie, jellyfinMediaId: undefined, jellyfinMediaId4k: "b".repeat(32) }])).toBe("b".repeat(32));
  expect(getSeerrPlaybackId(movie, [{ ...movie, status: "partial" }])).toBe(movie.jellyfinMediaId);
  const series: SeerrMedia = { ...movie, mediaType: "tv", status: "partial", seasons: [] };
  expect(getSeerrPlaybackId(series, [series])).toBe(movie.jellyfinMediaId);
  expect(getSeerrPlaybackId(movie, [{ ...movie, jellyfinMediaId: undefined }])).toBeUndefined();
  for (const status of ["unknown", "pending", "processing", "deleted", "blocklisted"] as const) {
    expect(getSeerrPlaybackId(movie, [{ ...movie, status }])).toBeUndefined();
  }
});
test("recent additions select available movies with playback IDs and valid dates, newest first", (): void => {
  const newer: SeerrMedia = { ...movie, id: 2, tmdbId: 20, mediaAddedAt: "2026-10-09T00:00:00Z" };
  const records: SeerrMedia[] = [movie, newer, { ...movie, id: 3, mediaType: "tv" }, { ...movie, id: 4, status: "processing" }, { ...movie, id: 5, jellyfinMediaId: undefined }, { ...movie, id: 6, mediaAddedAt: "invalid" }, { ...movie, id: 7, mediaAddedAt: undefined }];
  expect(getRecentlyAddedMovies(records, 50).map((record: SeerrMedia): number => record.id)).toEqual([2, 1]);
  expect(getRecentlyAddedMovies(records, 1)).toEqual([newer]);
  expect(getRecentlyAddedMovies([{ ...newer, jellyfinMediaId: undefined, jellyfinMediaId4k: "b".repeat(32), status: "partial" }], 50)).toHaveLength(1);
  expect(records[0]).toBe(movie);
});
