import type { DbItem } from "./db";

/**
 * Notification types
 */
export type NotificationType = "import" | "share" | "friend";

/**
 * Import notification data
 */
export interface ImportNotificationData {
  mediaType: "movie" | "tv";
  title: string;
  tmdbId: number;
  service: "seerr" | "radarr" | "sonarr";
  year: number;
}

/**
 * Notification interface
 */
export interface Notification extends DbItem {
  userId: string;
  type: NotificationType;
  read: boolean;
  dismissed: boolean;
  importData?: ImportNotificationData;
  message: string;
}
