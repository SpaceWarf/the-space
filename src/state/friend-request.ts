import type { DbItem } from "./db";

/**
 * Friend request status types
 */
export type FriendRequestStatus = "pending" | "accepted" | "denied";

/**
 * Friend request interface
 * Represents a friend request between two users
 */
export interface FriendRequest extends DbItem {
  /** ID of the user who sent the request */
  fromUserId: string;
  /** ID of the user who received the request */
  toUserId: string;
  /** Current status of the request */
  status: FriendRequestStatus;
}

