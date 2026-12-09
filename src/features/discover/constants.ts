import type { DiscoverFilters, DiscoverSortBy } from "../../state/discover";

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
