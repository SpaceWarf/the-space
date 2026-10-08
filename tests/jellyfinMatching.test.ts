import { expect, test } from "vitest";
import { findJellyfinItem } from "../src/utils/jellyfinMatching";
import type { JellyfinLibraryItem } from "../src/state/jellyfin";

const catalog: JellyfinLibraryItem[] = [
  { id: "movie", kind: "movie", title: "Example", tmdbId: 10, playable: true },
  { id: "series", kind: "series", title: "Example", tmdbId: 10, playable: true },
  { id: "episode", kind: "episode", title: "Pilot", seriesId: "series", seasonNumber: 1, tmdbId: 20, playable: true },
];
test("movie and TV identifiers cannot collide", (): void => {
  expect(findJellyfinItem({ tmdbId: 10, title: "Example", mediaType: "tv", releaseDate: null }, catalog)?.id).toBe("series");
});
test("seasons require actual episodes", (): void => {
  expect(findJellyfinItem({ tmdbId: 10, title: "Example", mediaType: "tv", releaseDate: null, seasonNumber: 2 }, catalog)).toBeUndefined();
});
test("ambiguous title fallbacks never choose arbitrary remakes", (): void => {
  const movies: JellyfinLibraryItem[] = [1970, 2020].map((year: number): JellyfinLibraryItem => ({ id: String(year), kind: "movie", title: "Example", year, playable: true }));
  expect(findJellyfinItem({ tmdbId: 99, title: "Example", mediaType: "movie", releaseDate: null }, movies)).toBeUndefined();
  expect(findJellyfinItem({ tmdbId: 99, title: "Example", mediaType: "movie", releaseDate: "2020-01-01" }, movies)?.id).toBe("2020");
});
test("conflicting provider IDs are not overridden by title", (): void => {
  expect(findJellyfinItem({ tmdbId: 99, title: "Example", mediaType: "movie", releaseDate: null }, catalog)).toBeUndefined();
});
