import type { DbItem } from "./db";

/**
 * Announcement interface
 */
export interface Announcement extends DbItem {
  /** The announcement message */
  message: string;
  /** Whether the announcement is active */
  active: boolean;
}
