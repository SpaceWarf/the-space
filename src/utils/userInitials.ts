import type { User } from "../state/user";

/**
 * Derives up-to-two-character initials from a user's display name.
 *
 * Uses the first letter of the first and last word when the name has multiple
 * words, otherwise the first two characters of a single word. Falls back to
 * "U" when no usable name is available.
 *
 * @param user - The user to derive initials from (may be null/undefined).
 * @returns Uppercase initials, or "U" when unavailable.
 */
export function getUserInitials(user: User | null | undefined): string {
  if (!user?.name) {
    return "U";
  }
  const name = user.name.trim();
  if (name === "") {
    return "U";
  }
  const parts = name.split(/\s+/);
  if (parts.length >= 2) {
    const firstInitial = parts[0][0] ?? "";
    const lastInitial = parts[parts.length - 1][0] ?? "";
    return `${firstInitial}${lastInitial}`.toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}
