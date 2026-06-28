import { useEffect, useState } from "react";
import { PlexService } from "../../../services/plex";
import type { PlexLibraryItem } from "../../../state/plex";
import { ErrorHandler } from "../../../utils/errorHandler";

/**
 * Session cache of recently-added Plex movies keyed by section + limit, so
 * re-mounting the tab does not re-hit the Plex server within a session.
 */
const recentlyAddedMoviesCache = new Map<string, PlexLibraryItem[]>();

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
 * Return shape for the usePlexRecentlyAdded hook.
 */
interface UsePlexRecentlyAddedResult {
  /** The recently-added Plex movies, newest first */
  movies: PlexLibraryItem[];
  /** Whether the Plex request is currently in flight */
  loading: boolean;
  /** Error message if the request failed, otherwise null */
  error: string | null;
}

/**
 * Fetches the most recently-added movies directly from Plex's dedicated
 * recently-added endpoint (bounded server-side by `limit`), rather than sorting
 * and slicing the full cached library on the client. Results are cached per
 * section + limit for the session.
 *
 * When `sectionId` is provided the per-section endpoint
 * (`/library/sections/{id}/recentlyAdded`) is used, scoping results to a single
 * Plex library; otherwise the server-wide `/library/recentlyAdded` endpoint is
 * used across all movie libraries.
 *
 * @param limit - Maximum number of movies to request from Plex
 * @param enabled - Whether the fetch should run
 * @param sectionId - Optional library section key to scope the request to a
 *   single Plex library
 * @returns The recently-added movies and loading/error state
 */
export function usePlexRecentlyAdded(
  limit: number,
  enabled: boolean,
  sectionId?: string
): UsePlexRecentlyAddedResult {
  const [movies, setMovies] = useState<PlexLibraryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = buildCacheKey(sectionId, limit);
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
        const fetched =
          sectionId === undefined
            ? await PlexService.getRecentlyAddedMovies(limit)
            : await PlexService.getRecentlyAddedMoviesForSection(
                sectionId,
                limit
              );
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
  }, [limit, enabled, sectionId]);

  return { movies, loading, error };
}
