export interface DbItem {
  id: string;
  createdAt: Date;
  updatedAt: Date;
  deleted: boolean;
}

/**
 * Enum-like object for database table names.
 * Provides strict typing and prevents use of forbidden enum syntax.
 */
export const DbTable = {
  USERS: "users",
  ITEMS: "items",
  LISTS: "lists",
  RANKINGS: "rankings",
  FRIEND_REQUESTS: "friend_requests",
  SHARE_REQUESTS: "share_requests",
  NOTIFICATIONS: "notifications",
  IMPORT_REQUESTS: "import_requests",
  ITEM_DELETE_LOCKS: "item_delete_locks",
  ANNOUNCEMENTS: "announcements",
  SAVED_FILTERS: "saved_filters",
} as const;
