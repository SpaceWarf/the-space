import { expect, test } from "vitest";
import { groupItemsBy } from "../src/features/library/hooks/useLibraryGroups";
import { isGroupByMode } from "../src/components/view-controls/groupBy";
import type { Item } from "../src/state/item";
import type { ItemStatus } from "../src/state/item";

/**
 * Builds a library Item fixture with sensible defaults.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture item
 */
function makeItem(overrides: Partial<Item> & Pick<Item, "id">): Item {
  return {
    userId: "user-1",
    title: "Item",
    status: "to_watch" satisfies ItemStatus,
    mediaType: "movie",
    tmdbId: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    posterPath: null,
    backdropPath: null,
    overview: "",
    releaseDate: null,
    voteAverage: null,
    voteCount: 0,
    popularity: 0,
    genres: [],
    originalLanguage: "en",
    originalTitle: "Item",
    tagline: "",
    homepage: "",
    ...overrides,
  };
}

test("genre grouping places a multi-genre item in every group, sorted alphabetically", (): void => {
  const action = { id: 28, name: "Action" };
  const drama = { id: 18, name: "Drama" };
  const comedy = { id: 35, name: "Comedy" };
  const items = [
    makeItem({ id: "a", title: "Blend", genres: [action, drama] }),
    makeItem({ id: "b", title: "Laugh", genres: [comedy] }),
    makeItem({ id: "c", title: "Genreless", genres: [] }),
  ];

  const groups = groupItemsBy(items, "genre");
  expect(groups.map((group) => group.label)).toEqual([
    "Action",
    "Comedy",
    "Drama",
  ]);
  // The multi-genre item appears in both of its groups; the genreless item
  // appears in none.
  expect(groups[0]?.items.map((item) => item.id)).toEqual(["a"]);
  expect(groups[2]?.items.map((item) => item.id)).toEqual(["a"]);
});

test("decade grouping buckets by release decade with a trailing Other group", (): void => {
  const items = [
    makeItem({ id: "nineties", releaseDate: "1999-06-15" }),
    makeItem({ id: "tens", releaseDate: "2010-06-15" }),
    makeItem({ id: "also-nineties", releaseDate: "1994-01-15" }),
    makeItem({ id: "undated", releaseDate: null }),
  ];

  const groups = groupItemsBy(items, "decade");
  expect(groups.map((group) => group.label)).toEqual([
    "1990s",
    "2010s",
    "Other",
  ]);
  expect(groups[0]?.items.map((item) => item.id)).toEqual([
    "nineties",
    "also-nineties",
  ]);
  expect(groups[2]?.items.map((item) => item.id)).toEqual(["undated"]);
});

test("mediaType grouping splits movies from TV shows", (): void => {
  const items = [
    makeItem({ id: "movie-1", mediaType: "movie" }),
    makeItem({ id: "show-1", mediaType: "tv" }),
    makeItem({ id: "movie-2", mediaType: "movie" }),
  ];

  const groups = groupItemsBy(items, "mediaType");
  expect(groups.map((group) => group.label)).toEqual(["Movies", "TV Shows"]);
  expect(groups[0]?.items.map((item) => item.id)).toEqual([
    "movie-1",
    "movie-2",
  ]);
  expect(groups[1]?.items.map((item) => item.id)).toEqual(["show-1"]);
});

test("status and none grouping modes return no groups", (): void => {
  const items = [makeItem({ id: "a" })];
  expect(groupItemsBy(items, "status")).toEqual([]);
  expect(groupItemsBy(items, "none")).toEqual([]);
});

test("isGroupByMode accepts the known modes and rejects anything else", (): void => {
  expect(isGroupByMode("status")).toBe(true);
  expect(isGroupByMode("genre")).toBe(true);
  expect(isGroupByMode("decade")).toBe(true);
  expect(isGroupByMode("mediaType")).toBe(true);
  expect(isGroupByMode("none")).toBe(true);

  expect(isGroupByMode("bogus")).toBe(false);
  // Case matters: the stored values are exact lowercase identifiers.
  expect(isGroupByMode("Status")).toBe(false);
  expect(isGroupByMode(null)).toBe(false);
  expect(isGroupByMode(undefined)).toBe(false);
  expect(isGroupByMode(42)).toBe(false);
});