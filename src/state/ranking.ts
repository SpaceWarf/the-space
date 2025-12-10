import type { DbItem } from "./db";
import type { ListItemMetadata } from "./list";

/**
 * Ranking interface
 * Represents a user-created ranking of items in a specific order
 */
export interface Ranking extends DbItem {
  /** User ID who owns this ranking */
  userId: string;
  /** Name of the ranking */
  name: string;
  /** Array of items with minimal metadata in the ranking, in order */
  items: ListItemMetadata[];
  /** Array of items with minimal metadata in the ranking that are not yet ranked */
  unrankedItems?: ListItemMetadata[];
  /** Whether the ranking is pinned (shown at the top) */
  pinned?: boolean;
  /** ID of the list this ranking is linked to (optional) */
  listId?: string;
  /** ID of the parent ranking (for recipient rankings) */
  parentRankingId?: string;
}
