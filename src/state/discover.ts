import type {
  LengthInterval,
  RatingFilter,
  YearInterval,
} from "../components/filters/types";
import type { TmdbDiscoverMovieResult } from "./tmdb";

/**
 * Supported sort orders for the Discover feed, matching TMDB's sort_by values.
 */
export type DiscoverSortBy =
  | "popularity.desc"
  | "vote_average.desc"
  | "primary_release_date.desc"
  | "revenue.desc";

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
  /** Sort order for results */
  sortBy: DiscoverSortBy;
}

/**
 * Aggregated taste signal derived from a member's Letterboxd ratings combined
 * with the TMDB recommendations graph. Used to personalize/re-rank Discover.
 */
export interface TasteProfile {
  /** Number of rated films found in the Letterboxd feed */
  ratedCount: number;
  /** TMDB ids of every rated film (used for exclusion) */
  ratedTmdbIds: Set<number>;
  /** Weighted recommendation score keyed by candidate TMDB id */
  recommendationScoreByTmdbId: Map<number, number>;
  /** How many highly-rated films recommended each candidate TMDB id */
  recommendedByCountByTmdbId: Map<number, number>;
  /** Titles of the highly-rated films that recommended each candidate TMDB id */
  recommendedBySeedsByTmdbId: Map<number, string[]>;
  /** Genre affinity weight keyed by genre id (can be negative) */
  genreAffinityByGenreId: Map<number, number>;
  /** Robust recommendation-score reference (high percentile) for absolute normalization */
  recommendationReference: number;
  /** Largest genre affinity magnitude in the profile, for absolute normalization */
  genreReference: number;
}

/**
 * A Discover candidate paired with its personalization scoring metadata.
 */
export interface ScoredDiscoverResult {
  /** The underlying TMDB discover result */
  result: TmdbDiscoverMovieResult;
  /** Final ranking score (higher is better) */
  score: number;
  /** Number of the user's favorites that recommended this title (0 if none) */
  recommendedByCount: number;
  /** Titles of the user's favorites that recommended this title */
  recommendedBy: string[];
  /** Normalized taste-match percentage (0-100), present when personalized */
  matchPercent: number | null;
  /** Base popularity component as a TMDB-rank percentile (0-100), present when personalized */
  basePercent: number | null;
  /** Normalized overall ranking weight (0-100) used for sort order, present when personalized */
  weight: number | null;
}
