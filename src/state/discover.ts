import type {
  LengthInterval,
  RatingFilter,
  YearInterval,
} from "../components/filters/types";

/**
 * Supported sort orders for the Discover feed, matching TMDB's sort_by values.
 */
export type DiscoverSortBy =
  | "popularity.desc"
  | "vote_average.desc"
  | "primary_release_date.desc"
  | "revenue.desc";

/**
 * A selected keyword or person, carrying both its TMDB id (for the query) and
 * its display name (for chips).
 */
export interface DiscoverTag {
  id: number;
  name: string;
}

/**
 * User-controlled filters for the Discover feed. Year, rating, and length use
 * the same interval-based models as the Library filters; they are translated to
 * TMDB /discover/movie query parameters when the request is built.
 */
export interface DiscoverFilters {
  /** Selected TMDB genre ids (AND-combined by TMDB) */
  genreIds: number[];
  /** Selected release-year decade intervals */
  yearIntervals: YearInterval[];
  /** Minimum rating filter ("all" for no minimum) */
  ratingFilter: RatingFilter;
  /** Selected runtime-length intervals */
  lengthIntervals: LengthInterval[];
  /** ISO 639-1 original language code, or null for any language */
  originalLanguage: string | null;
  /** Selected actors to refine by (OR-combined) */
  cast: DiscoverTag[];
  /** Sort order for results */
  sortBy: DiscoverSortBy;
}
