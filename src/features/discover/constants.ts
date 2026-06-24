import type { DiscoverFilters, DiscoverSortBy } from "../../state/discover";

/**
 * Number of TMDB pages (20 results each) to fetch per Discover query. The feed
 * is capped at this many pages so the full candidate pool can be ranked once
 * and displayed without pagination (avoiding re-rank "jumbling").
 */
export const DISCOVER_MAX_PAGES = 5;

/**
 * Default filter state for the Discover feed.
 */
export const DEFAULT_DISCOVER_FILTERS: DiscoverFilters = {
  genreIds: [],
  yearIntervals: [],
  ratingFilter: "all",
  lengthIntervals: [],
  originalLanguage: null,
  sortBy: "popularity.desc",
};

/**
 * Sort options presented in the Discover filter panel.
 */
export const SORT_OPTIONS: ReadonlyArray<{
  value: DiscoverSortBy;
  label: string;
}> = [
  { value: "popularity.desc", label: "Popularity" },
  { value: "vote_average.desc", label: "Rating" },
  { value: "primary_release_date.desc", label: "Newest" },
  { value: "revenue.desc", label: "Box office" },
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
