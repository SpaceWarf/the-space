import type { DbItem } from "./db";

/**
 * User role types
 */
export type UserRole = "user" | "admin";

/**
 * User interface
 * Represents a user in the system
 */
export interface User extends DbItem {
  /** User's display name */
  name: string;
  /** User's unique code */
  code: string;
  /** User's role (defaults to "user" if not specified) */
  role?: UserRole;
  /** Letterboxd account username used to personalize Discover (optional) */
  letterboxdUsername?: string;
  /**
   * Minimum Letterboxd star rating (0.5 - 5) a film must have to be used as a
   * seed for Discover recommendations. Optional; falls back to the service
   * default when unset.
   */
  letterboxdPositiveRatingThreshold?: number;
}
