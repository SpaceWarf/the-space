import type { DbItem } from "./db";

/**
 * List interface
 * Represents a user-created list of items
 */
export interface List extends DbItem {
  /** User ID who owns this list */
  userId: string;
  /** Name of the list */
  name: string;
  /** Array of TMDB IDs of items in the list */
  tmdbIds: number[];
  /** Whether the list is pinned (shown at the top) */
  pinned?: boolean;
}


