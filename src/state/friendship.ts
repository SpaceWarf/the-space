import type { DbItem } from "./db";

/**
 * Friendship interface
 * Represents an accepted friendship between two users
 */
export interface Friendship extends DbItem {
  /** ID of the first user in the friendship */
  userId1: string;
  /** ID of the second user in the friendship */
  userId2: string;
}

