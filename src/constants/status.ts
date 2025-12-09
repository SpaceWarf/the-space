/**
 * Status-related constants
 * Centralized status values for type safety
 */

export const FRIEND_REQUEST_STATUS = {
  PENDING: "pending",
  ACCEPTED: "accepted",
  DENIED: "denied",
} as const;

export const ITEM_STATUS = {
  TO_WATCH: "to_watch",
  WATCHING: "watching",
  WATCHED: "watched",
} as const;

export const DOWNLOAD_STATUS = {
  FETCHING: "fetching",
  DOWNLOADED: "downloaded",
} as const;

export type FriendRequestStatus =
  (typeof FRIEND_REQUEST_STATUS)[keyof typeof FRIEND_REQUEST_STATUS];

export type ItemStatus = (typeof ITEM_STATUS)[keyof typeof ITEM_STATUS];

export type DownloadStatus =
  (typeof DOWNLOAD_STATUS)[keyof typeof DOWNLOAD_STATUS];

