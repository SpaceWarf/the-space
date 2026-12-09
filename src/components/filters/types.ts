/**
 * Sort options
 */
export type SortOption =
  | "title_asc"
  | "title_desc"
  | "release_date_asc"
  | "release_date_desc"
  | "rating_asc"
  | "rating_desc"
  | "added_date_asc"
  | "added_date_desc";

/**
 * Media type filter
 */
export type MediaTypeFilter = "all" | "movie" | "tv";

/**
 * Length filter interval
 */
export type LengthInterval =
  | "less_than_60"
  | "60_90"
  | "90_120"
  | "more_than_120";

/**
 * Download status filter
 */
export type DownloadStatusFilter =
  | "all"
  | "downloaded"
  | "queued"
  | "missing"
  | "unreleased"
  | "none";

/**
 * Rating filter (minimum rating)
 */
export type RatingFilter =
  | "all"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10";

