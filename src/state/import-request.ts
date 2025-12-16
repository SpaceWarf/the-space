import type { DbItem } from "./db";

/**
 * Import request interface
 * Represents a user's request to import a specific movie or TV series
 */
export interface ImportRequest extends DbItem {
  /** User ID who requested the import */
  userId: string;
  /** TMDB ID of the requested item */
  tmdbId: number;
  /** Media type (movie or TV series) */
  mediaType: "movie" | "tv";
  /** Season number (only for TV series, undefined for movies or when requesting entire series) */
  seasonNumber?: number;
}
