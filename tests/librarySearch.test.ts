import { expect, test } from "vitest";
import { itemMatchesSearchQuery } from "../src/components/filters/predicates";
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

test("search matches the title case-insensitively", (): void => {
  const item = makeItem({ id: "a", title: "The Matrix" });
  expect(itemMatchesSearchQuery(item, "matrix")).toBe(true);
  expect(itemMatchesSearchQuery(item, "MATRIX")).toBe(true);
  expect(itemMatchesSearchQuery(item, "matr")).toBe(true);
  expect(itemMatchesSearchQuery(item, "godfather")).toBe(false);
});

test("search matches genre names", (): void => {
  const item = makeItem({
    id: "a",
    title: "Something",
    genres: [{ id: 18, name: "Drama" }],
  });
  expect(itemMatchesSearchQuery(item, "drama")).toBe(true);
  expect(itemMatchesSearchQuery(item, "dram")).toBe(true);
  expect(itemMatchesSearchQuery(item, "comedy")).toBe(false);
});

test("search matches director (movies) and creator (TV)", (): void => {
  const movie = makeItem({ id: "a", title: "Movie", director: "Christopher Nolan" });
  const show = makeItem({ id: "b", title: "Show", mediaType: "tv", creator: "Vince Gilligan" });

  expect(itemMatchesSearchQuery(movie, "nolan")).toBe(true);
  expect(itemMatchesSearchQuery(movie, "gilligan")).toBe(false);
  expect(itemMatchesSearchQuery(show, "gilligan")).toBe(true);
  expect(itemMatchesSearchQuery(show, "nolan")).toBe(false);
});

test("search matches the release year, including a year fragment", (): void => {
  const item = makeItem({ id: "a", title: "Old Thing", releaseDate: "1999-06-15" });
  expect(itemMatchesSearchQuery(item, "1999")).toBe(true);
  // A fragment of the year matches too (substring semantics).
  expect(itemMatchesSearchQuery(item, "19")).toBe(true);
  expect(itemMatchesSearchQuery(item, "2001")).toBe(false);

  const undated = makeItem({ id: "b", title: "Undated", releaseDate: null });
  expect(itemMatchesSearchQuery(undated, "1999")).toBe(false);
});

test("multi-token queries AND across tokens", (): void => {
  const item = makeItem({
    id: "a",
    title: "Alien",
    genres: [{ id: 878, name: "Science Fiction" }],
    releaseDate: "1979-06-15",
  });
  // Both tokens must match somewhere on the item.
  expect(itemMatchesSearchQuery(item, "science fiction 1979")).toBe(true);
  expect(itemMatchesSearchQuery(item, "science fiction 2001")).toBe(false);
  expect(itemMatchesSearchQuery(item, "  alien   1979  ")).toBe(true);
});

test("an empty or whitespace-only query matches everything", (): void => {
  const item = makeItem({ id: "a" });
  expect(itemMatchesSearchQuery(item, "")).toBe(true);
  expect(itemMatchesSearchQuery(item, "   ")).toBe(true);
});