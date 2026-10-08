import type { JellyfinLibraryItem } from "../state/jellyfin";
import type { TmdbDiscoverMovieResult } from "../state/tmdb";

export const recentMoviesCache = new Map<string, JellyfinLibraryItem[]>();
export const recentDetailsCache = new Map<string, TmdbDiscoverMovieResult[]>();
export const resolvedMovieIdsCache = new Map<string, number | null>();

export function clearJellyfinCaches(): void {
  recentMoviesCache.clear();
  recentDetailsCache.clear();
  resolvedMovieIdsCache.clear();
}
