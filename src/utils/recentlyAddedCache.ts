import type { TmdbDiscoverMovieResult } from "../state/tmdb";

export const recentDetailsCache = new Map<string, TmdbDiscoverMovieResult[]>();

export function clearRecentlyAddedCache(): void {
  recentDetailsCache.clear();
}
