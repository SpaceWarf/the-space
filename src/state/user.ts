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
}
