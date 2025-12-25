import type { User, UserRole } from "../state/user";

/**
 * Default user role
 */
export const DEFAULT_USER_ROLE: UserRole = "user";

/**
 * Gets the role of a user, defaulting to "user" if not specified
 * @param user - The user object
 * @returns The user's role
 */
export function getUserRole(user: User | null | undefined): UserRole {
  return user?.role ?? DEFAULT_USER_ROLE;
}

/**
 * Checks if a user has a specific role
 * @param user - The user object
 * @param role - The role to check for
 * @returns True if the user has the specified role
 */
export function hasRole(
  user: User | null | undefined,
  role: UserRole
): boolean {
  return getUserRole(user) === role;
}

/**
 * Checks if a user is an admin
 * @param user - The user object
 * @returns True if the user is an admin
 */
export function isAdmin(user: User | null | undefined): boolean {
  return hasRole(user, "admin");
}

/**
 * Checks if a user is a regular user (not admin)
 * @param user - The user object
 * @returns True if the user is a regular user
 */
export function isUser(user: User | null | undefined): boolean {
  return hasRole(user, "user");
}

/**
 * Checks if a user has any of the specified roles
 * @param user - The user object
 * @param roles - Array of roles to check for
 * @returns True if the user has any of the specified roles
 */
export function hasAnyRole(
  user: User | null | undefined,
  roles: UserRole[]
): boolean {
  const userRole = getUserRole(user);
  return roles.includes(userRole);
}

