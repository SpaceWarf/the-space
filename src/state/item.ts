import type { DbItem } from "./db";
import type { TmdbEnrichedItem } from "./tmdb";

/**
 * Item status types
 */
export type ItemStatus = "to_watch" | "watching" | "watched";

/**
 * Library item interface
 * Represents a movie or TV series in a user's library
 */
export interface Item extends DbItem, TmdbEnrichedItem {
  /** TMDB ID of the item */
  tmdbId: number;
  /** User ID who owns this item */
  userId: string;
  /** Current status of the item */
  status: ItemStatus;
  /** Season number (only for TV shows, undefined for movies) */
  seasonNumber?: number;
}
