import { expect, test } from "vitest";
import {
  applySnapshotToLibraryFilterState,
  parseLibraryFilterStateFromSearchParams,
  sameLibraryFilterState,
  serializeLibraryFilterStateToSearchParams,
  toSavedFilterSnapshot,
  type LibraryFilterState,
} from "../src/state/library-filter";
import type { SavedFilterSnapshot } from "../src/state/saved-filter";

/**
 * Builds a baseline model with the given overrides, for mapper tests.
 */
function makeModel(
  overrides: Partial<LibraryFilterState> = {}
): LibraryFilterState {
  return {
    searchQuery: "",
    mediaTypeFilter: "all",
    lengthIntervals: [],
    downloadStatusFilter: "all",
    director: null,
    productionCompany: null,
    productionCountry: null,
    ratingFilter: "all",
    genreIds: [],
    decade: null,
    year: null,
    watchedFilter: null,
    sort: "added_date_desc",
    groupBy: "status",
    ...overrides,
  };
}

test("parse maps every URL param onto the model", (): void => {
  const params = new URLSearchParams(
    "search=dune&mediaType=movie&length=60_90,90_120&downloadStatus=fetching" +
      "&director=Villeneuve&productionCompany=Legendary&productionCountry=United+States+of+America" +
      "&rating=7&genres=18,878&decade=1990&year=1994&watched=2026-06&sort=title_asc"
  );
  const model = parseLibraryFilterStateFromSearchParams(params, "added_date_desc", "status");

  expect(model.searchQuery).toBe("dune");
  expect(model.mediaTypeFilter).toBe("movie");
  expect(model.lengthIntervals).toEqual(["60_90", "90_120"]);
  // The legacy "fetching" download status maps to its replacement.
  expect(model.downloadStatusFilter).toBe("queued");
  expect(model.director).toBe("Villeneuve");
  expect(model.productionCompany).toBe("Legendary");
  expect(model.productionCountry).toBe("United States of America");
  expect(model.ratingFilter).toBe("7");
  expect(model.genreIds).toEqual([18, 878]);
  expect(model.decade).toBe(1990);
  expect(model.year).toBe(1994);
  expect(model.watchedFilter?.start.getFullYear()).toBe(2026);
  expect(model.sort).toBe("title_asc");
  expect(model.groupBy).toBe("status");
});

test("parse falls back to the persisted sort when the URL carries none", (): void => {
  const params = new URLSearchParams("search=dune");
  const model = parseLibraryFilterStateFromSearchParams(params, "title_asc", "none");
  expect(model.sort).toBe("title_asc");
  expect(model.groupBy).toBe("none");
});

test("serialize round-trips through parse", (): void => {
  const model = makeModel({
    searchQuery: "dune",
    mediaTypeFilter: "tv",
    lengthIntervals: ["more_than_120"],
    downloadStatusFilter: "none",
    director: "Lynch",
    productionCompany: "Paramount",
    productionCountry: "France",
    ratingFilter: "8",
    genreIds: [18],
    decade: 2020,
    year: 2021,
    // Local-time day boundaries, exactly as parseWatchedParam constructs them.
    watchedFilter: {
      start: new Date(2026, 5, 1, 0, 0, 0, 0),
      end: new Date(2026, 6, 0, 23, 59, 59, 999),
    },
    sort: "rating_desc",
    groupBy: "none",
  });

  const params = new URLSearchParams();
  serializeLibraryFilterStateToSearchParams(params, model, "added_date_desc", null);
  const reparsed = parseLibraryFilterStateFromSearchParams(params, model.sort, model.groupBy);

  expect(sameLibraryFilterState(model, reparsed)).toBe(true);
});

test("serialize keeps foreign params and drops inactive filters", (): void => {
  const params = new URLSearchParams("utm_source=newsletter");
  const model = makeModel({ searchQuery: "dune" });
  serializeLibraryFilterStateToSearchParams(params, model, "added_date_desc", null);

  expect(params.get("utm_source")).toBe("newsletter");
  expect(params.get("search")).toBe("dune");
  // Default-valued filters are absent, not empty.
  expect(params.has("mediaType")).toBe(false);
  expect(params.has("sort")).toBe(false);
  expect(params.has("genres")).toBe(false);
});

test("a legacy snapshot applies without orphaning sort and grouping", (): void => {
  const prev = makeModel({ sort: "rating_desc", groupBy: "none" });
  const legacy: SavedFilterSnapshot = {
    searchQuery: "heat",
    mediaTypeFilter: "movie",
    lengthIntervals: [],
    downloadStatusFilter: "all",
    director: null,
    productionCompany: null,
    productionCountry: null,
    ratingFilter: "all",
    genreIds: [],
  };

  const next = applySnapshotToLibraryFilterState(prev, legacy);
  expect(next.searchQuery).toBe("heat");
  expect(next.decade).toBeNull();
  expect(next.year).toBeNull();
  // Legacy presets leave the toolbar state untouched.
  expect(next.sort).toBe("rating_desc");
  expect(next.groupBy).toBe("none");
});

test("the snapshot mapper preserves the Firestore field names and drops the watched filter", (): void => {
  const model = makeModel({
    watchedFilter: { start: new Date("2026-06-01"), end: new Date("2026-06-30") },
    sort: "title_asc",
    groupBy: "none",
  });
  const snapshot = toSavedFilterSnapshot(model);

  expect(Object.keys(snapshot).sort()).toEqual(
    [
      "searchQuery",
      "mediaTypeFilter",
      "lengthIntervals",
      "downloadStatusFilter",
      "director",
      "productionCompany",
      "productionCountry",
      "ratingFilter",
      "genreIds",
      "decade",
      "year",
      "sort",
      "groupBy",
    ].sort()
  );
  expect(snapshot.sort).toBe("title_asc");
  expect(snapshot.groupBy).toBe("none");
});
