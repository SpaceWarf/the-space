/**
 * Route path constants
 * Centralized route definitions for type safety
 */

export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  SIGNUP: "/signup",
  PROFILE: "/profile",
  DISCOVER: "/discover",
  LIBRARY: "/library",
  LIBRARY_ITEM: (tmdbId: string | number) => `/library/${tmdbId}`,
  COLLECTIONS: "/collections",
  COLLECTION_DETAIL: (listId: string) => `/collections/${listId}`,
  RANKINGS: "/rankings",
  RANKING_DETAIL: (rankingId: string) => `/rankings/${rankingId}`,
  NOTIFICATIONS: "/notifications",
} as const;

