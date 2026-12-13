// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { expect, test, beforeEach } from "vitest";
import { useLibraryFilterState } from "../src/hooks/useLibraryFilterState";
import { listItemMatchesItem, type ListItemMetadata } from "../src/state/list";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/** The hook state most recently rendered by the probe, for assertions. */
let hookState: ReturnType<typeof useLibraryFilterState>;
/** The router navigate function captured from the probe. */
let navigate: (to: string) => void;
/** The current location search string, captured during render. */
let currentSearch: string;

let root: Root;

function FilterProbe(): null {
  hookState = useLibraryFilterState({
    items: [],
    defaultSort: "added_date_desc",
    sortStorageKey: "space.library.sort",
    groupByStorageKey: "space.library.groupBy",
    defaultGroupBy: "status",
  });
  navigate = useNavigate();
  currentSearch = useLocation().search;
  return null;
}

/**
 * Mounts the filter-state probe inside a MemoryRouter at the given entry.
 * @param entry - The initial router location (path + search)
 */
async function mount(entry: string): Promise<void> {
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <MemoryRouter initialEntries={[entry]}>
        <FilterProbe />
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  localStorage.clear();
});

test("URL navigation drives the filter state (Back/Forward)", async (): Promise<void> => {
  await mount("/library?mediaType=movie");
  expect(hookState.filters.mediaTypeFilter).toBe("movie");

  // A click-through navigation (e.g. from a stats chart) changes the URL; the
  // filter state must follow instead of staying at its mount-time values.
  await act(async (): Promise<void> => {
    navigate("/library?search=inception&mediaType=tv&genres=18");
  });
  expect(hookState.filters.searchQuery).toBe("inception");
  expect(hookState.filters.mediaTypeFilter).toBe("tv");
  expect(hookState.filters.genreIds).toEqual([18]);

  // Navigating back to a bare /library clears the URL-driven filters.
  await act(async (): Promise<void> => {
    navigate("/library");
  });
  expect(hookState.filters.searchQuery).toBe("");
  expect(hookState.filters.mediaTypeFilter).toBe("all");
  expect(hookState.filters.genreIds).toEqual([]);
});

test("foreign URL params survive filter changes", async (): Promise<void> => {
  await mount("/library?utm_source=newsletter&mediaType=movie");
  expect(currentSearch).toContain("utm_source=newsletter");

  // Changing a filter rebuilds the managed params but must merge into the
  // existing ones, not replace them.
  await act(async (): Promise<void> => {
    hookState.patch({ searchQuery: "dune" });
  });
  expect(currentSearch).toContain("utm_source=newsletter");
  expect(currentSearch).toContain("search=dune");

  // Resetting removes the managed filter params but keeps the foreign one.
  await act(async (): Promise<void> => {
    hookState.resetFilters();
  });
  expect(currentSearch).toContain("utm_source=newsletter");
  expect(currentSearch).not.toContain("search=");
  expect(currentSearch).not.toContain("mediaType=");
});

test("a year filter counts as active", async (): Promise<void> => {
  await mount("/library");
  expect(hookState.hasActiveFilters).toBe(false);

  // A deep link like ?decade=1990&year=1994 filters results but must show the
  // reset affordance (year alone is invalid: a year narrows a decade).
  await act(async (): Promise<void> => {
    navigate("/library?decade=1990&year=1994");
  });
  expect(hookState.filters.decade).toBe(1990);
  expect(hookState.filters.year).toBe(1994);
  expect(hookState.hasActiveFilters).toBe(true);

  await act(async (): Promise<void> => {
    hookState.resetFilters();
  });
  expect(hookState.hasActiveFilters).toBe(false);
});

test("listItemMatchesItem distinguishes TV seasons by identity", (): void => {
  const movieList: ListItemMetadata = {
    tmdbId: 603,
    posterPath: null,
    title: "The Matrix",
    mediaType: "movie",
    releaseDate: null,
    genres: [],
  };
  // Movies match on tmdbId alone.
  expect(listItemMatchesItem(movieList, { tmdbId: 603, mediaType: "movie" })).toBe(true);
  expect(listItemMatchesItem(movieList, { tmdbId: 604, mediaType: "movie" })).toBe(false);

  const seasonList: ListItemMetadata = {
    ...movieList,
    mediaType: "tv",
    seasonNumber: 1,
  };
  // TV series must also match the seasonNumber.
  expect(
    listItemMatchesItem(seasonList, { tmdbId: 603, mediaType: "tv", seasonNumber: 1 })
  ).toBe(true);
  expect(
    listItemMatchesItem(seasonList, { tmdbId: 603, mediaType: "tv", seasonNumber: 2 })
  ).toBe(false);
  // An undefined season (whole show) only matches another whole-show entry.
  expect(
    listItemMatchesItem(seasonList, { tmdbId: 603, mediaType: "tv" })
  ).toBe(false);
  expect(
    listItemMatchesItem(
      { ...seasonList, seasonNumber: undefined },
      { tmdbId: 603, mediaType: "tv" }
    )
  ).toBe(true);
});