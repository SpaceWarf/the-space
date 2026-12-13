import type { DiscoverFilters, DiscoverSortBy } from "../../state/discover";
import type { DiscoverTab } from "./components/DiscoverTabs";

/**
 * The id of the tabpanel element that hosts the active Discover tab's content.
 * Every tab button references it via aria-controls; the Discover page renders
 * the panel wrapper around the active tab's content.
 */
export const DISCOVER_PANEL_ID = "discover-tabpanel";

/**
 * The id of a Discover tab button, used by the tabpanel's aria-labelledby.
 * @param tab - The tab whose button id to build
 * @returns The tab button's element id
 */
export function discoverTabId(tab: DiscoverTab): string {
  return `discover-tab-${tab}`;
}

/**
 * The client-side sort key used by tabs whose results are not fetched through
 * TMDB discover (Recently Added, Recommendations): the neutral server sort keys
 * plus "default", which preserves the list's intrinsic order.
 *
 * The boundary between Discover's two sort systems: a TMDB query always sorts,
 * so "default" has no server-side equivalent; "revenue" is movie-only
 * server-side and is never offered client-side. The conversion is structural —
 * any ClientSortKey other than "default" is a valid DiscoverSortBy.
 */
export type ClientSortKey = DiscoverSortBy | "default";

/**
 * The localStorage keys for Discover's persisted view preferences.
 *
 * Persistence policy: sort persists per tab, one namespaced key per tab, all
 * defined here. Filters are URL-derived (the Discover page's writer and sync
 * effects); sort is a view preference, not a shareable filter value, so the URL
 * never carries it.
 *
 * Movies/TV sort is persisted from the page component (it lives in the
 * URL-synced filter model); Recommendations/Recently Added sort is persisted
 * inside the tab components (it is a client-side preference outside the model).
 * The key strings are unchanged.
 */
export const DISCOVER_PERSISTENCE_KEYS = {
  moviesSort: "space.discover.movies.sort",
  tvSort: "space.discover.tv.sort",
  recommendationsSort: "space.discover.recommendations.sort",
  recentlyAddedSort: "space.discover.recentlyAdded.sort",
  recAlgorithm: "space.discover.rec.algorithm",
} as const;

/**
 * Default filter state for the Discover feed.
 */
export const DEFAULT_DISCOVER_FILTERS: DiscoverFilters = {
  genreIds: [],
  decade: null,
  year: null,
  ratingFilter: "all",
  lengthIntervals: [],
  originalLanguage: null,
  cast: [],
  sortBy: "popularity",
};

/**
 * A selectable sort option.
 */
export interface SortOption {
  value: DiscoverSortBy;
  label: string;
}

/**
 * Sort options for the Movies feed.
 */
export const MOVIE_SORT_OPTIONS: ReadonlyArray<SortOption> = [
  { value: "popularity", label: "Popularity" },
  { value: "rating", label: "Rating" },
  { value: "newest", label: "Newest" },
  { value: "revenue", label: "Box office" },
];

/**
 * Sort options for the TV Series feed (no box office).
 */
export const TV_SORT_OPTIONS: ReadonlyArray<SortOption> = [
  { value: "popularity", label: "Popularity" },
  { value: "rating", label: "Rating" },
  { value: "newest", label: "Newest" },
];

/**
 * Original-language options (ISO 639-1 codes; null means any language).
 */
export const LANGUAGE_OPTIONS: ReadonlyArray<{
  value: string | null;
  label: string;
}> = [
  { value: null, label: "Any language" },
  { value: "en", label: "English" },
  { value: "fr", label: "French" },
  { value: "es", label: "Spanish" },
  { value: "de", label: "German" },
  { value: "it", label: "Italian" },
  { value: "ja", label: "Japanese" },
  { value: "ko", label: "Korean" },
  { value: "zh", label: "Chinese" },
  { value: "hi", label: "Hindi" },
];
