import type { DbItem } from "./db";

/**
 * Ranking interface
 * Represents a user-created ranking of items in a specific order
 */
export interface Ranking extends DbItem {
  /** User ID who owns this ranking */
  userId: string;
  /** Name of the ranking */
  name: string;
  /** Array of TMDB IDs of items in the ranking, in order */
  tmdbIds: number[];
  /** Array of TMDB IDs of items in the ranking that are not yet ranked */
  unrankedTmdbIds?: number[];
  /** Whether the ranking is pinned (shown at the top) */
  pinned?: boolean;
  /** ID of the list this ranking is linked to (optional) */
  listId?: string;
}

