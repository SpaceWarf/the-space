import type { DbItem } from "./db";

/**
 * Share request status types
 */
export type ShareRequestStatus = "pending" | "accepted" | "denied";

/**
 * ShareRequest interface
 * Represents a request to share a collection (list) with a friend
 */
export interface ShareRequest extends DbItem {
  /** User ID who sent the share request */
  fromUserId: string;
  /** User ID who received the share request */
  toUserId: string;
  /** Current status of the share request */
  status: ShareRequestStatus;
  /** ID of the collection (list) being shared */
  listId?: string;
  /** ID of the ranking being shared (for future implementation) */
  rankingId?: string;
}
