import type {
  LengthInterval,
  RatingFilter,
} from "../components/filters/types";

/**
 * Neutral sort keys for the Discover feed. These are translated to the correct
 * TMDB sort_by value per media type (movie vs tv) when the request is built.
 * "revenue" is movie-only.
 */
export type DiscoverSortBy = "popularity" | "rating" | "newest" | "revenue";

/**
 * A selected keyword or person, carrying both its TMDB id (for the query) and
 * its display name (for chips).
 */
export interface DiscoverTag {
  id: number;
  name: string;
}

/**
 * User-controlled filters for the Discover feed. Decade/year, rating, and
 * length use the same models as the Library filters; they are translated to
 * TMDB /discover/movie query parameters when the request is built.
 */
export interface DiscoverFilters {
  /** Selected TMDB genre ids (AND-combined by TMDB) */
  genreIds: number[];
  /** Selected decade start year (null for any decade) */
  decade: number | null;
  /** Selected exact release year within the decade (null for any year) */
  year: number | null;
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
