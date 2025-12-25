import type { DbItem } from "./db";

/**
 * Item delete lock interface
 * Tracks how many libraries have an item in to_watch or watching status
 */
export interface ItemDeleteLock extends DbItem {
  /** TMDB ID of the item */
  tmdbId: number;
  /** Count of libraries that have this item in to_watch or watching status */
  count: number;
  /** Whether the item is admin-locked */
  adminLocked: boolean;
}
