import { useContext, useEffect, useState } from "react";
import { DataContext } from "../../../contexts/DataContext";
import { JellyfinService } from "../../../services/jellyfin";
import type { JellyfinLibraryItem } from "../../../state/jellyfin";
import { ErrorHandler } from "../../../utils/errorHandler";
import { recentMoviesCache as recentlyAddedMoviesCache } from "../../../utils/jellyfinCache";

/**
 * Session cache of recently-added Jellyfin movies keyed by section + limit, so
 * re-mounting the tab does not re-hit the Jellyfin server within a session.
 */

/**
 * Builds the session-cache key for a given section/limit combination.
 * @param sectionId - The library section key, or undefined for server-wide
 * @param limit - The requested item limit
 * @returns A stable cache key
 */
function buildCacheKey(sectionId: string | undefined, limit: number): string {
  return [sectionId ?? "all", limit].join(":");
}

/**
 * Return shape for the useJellyfinRecentlyAdded hook.
 */
interface UseJellyfinRecentlyAddedResult {
  /** The recently-added Jellyfin movies, newest first */
  movies: JellyfinLibraryItem[];
  /** Whether the Jellyfin request is currently in flight */
  loading: boolean;
  /** Error message if the request failed, otherwise null */
  error: string | null;
}

/**
 * Fetches bounded, date-ordered movies through the authenticated callable.
 * Library scope is configured on the server.
 *
 * @param limit - Maximum number of movies to request from Jellyfin
 * @param enabled - Whether the fetch should run
 * @returns The recently-added movies and loading/error state
 */
export function useJellyfinRecentlyAdded(
  limit: number,
  enabled: boolean,
): UseJellyfinRecentlyAddedResult {
  const { userData, mediaRefreshVersion } = useContext(DataContext);
  const [movies, setMovies] = useState<JellyfinLibraryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setMovies([]);
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = buildCacheKey(`${userData?.id ?? "anonymous"}:${mediaRefreshVersion}`, limit);
    const cached = recentlyAddedMoviesCache.get(cacheKey);
    if (cached) {
      setMovies(cached);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadMovies = async (): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const fetched = await JellyfinService.getRecentlyAddedMovies(limit);
        if (cancelled) {
          return;
        }
        recentlyAddedMoviesCache.set(cacheKey, fetched);
        setMovies(fetched);
      } catch (err) {
        if (!cancelled) {
          setError(ErrorHandler.getUserMessage(err));
          setMovies([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadMovies();

    return () => {
      cancelled = true;
    };
  }, [limit, enabled, userData?.id, mediaRefreshVersion]);

  return { movies, loading, error };
}
