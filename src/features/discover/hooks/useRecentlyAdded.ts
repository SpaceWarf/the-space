import { useContext, useEffect, useState } from "react";
import { DataContext } from "../../../contexts/DataContext";
import { TmdbService } from "../../../services/tmdb";
import type { SeerrMedia } from "../../../state/seerr";
import type {
  TmdbDiscoverMovieResult,
  TmdbMovieDetailsResponse,
} from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";
import { recentDetailsCache as recentlyAddedCache } from "../../../utils/recentlyAddedCache";

/**
 * Return shape for the useRecentlyAdded hook.
 */
interface UseRecentlyAddedResult {
  /** TMDB-enriched results for the recently-added Seerr movies (newest first) */
  results: TmdbDiscoverMovieResult[];
  /** Whether the TMDB data is currently loading */
  loading: boolean;
  /** Error message if the data failed to load */
  error: string | null;
}

/**
 * Maps a TMDB movie details response into the discover-result shape used by the
 * shared results grid.
 * @param details - The TMDB movie details
 * @returns The equivalent discover movie result
 */
function detailsToDiscoverResult(
  details: TmdbMovieDetailsResponse
): TmdbDiscoverMovieResult {
  return {
    id: details.id,
    title: details.title,
    original_title: details.original_title,
    overview: details.overview,
    poster_path: details.poster_path,
    backdrop_path: details.backdrop_path,
    release_date: details.release_date,
    vote_average: details.vote_average,
    vote_count: details.vote_count,
    popularity: details.popularity,
    genre_ids: details.genres.map((genre) => genre.id),
    original_language: details.original_language,
    adult: details.adult,
    video: details.video,
    runtime: details.runtime,
  };
}

/**
 * Fetches TMDB data for the supplied recently-added Seerr movies so they can be
 * displayed with the standard poster, preserving input order and caching per
 * media-ID set for the session.
 *
 * @param movies - The recently-added Seerr movies
 * @param enabled - Whether the recently-added view is active
 * @returns The TMDB results and loading/error state
 */
export function useRecentlyAdded(
  movies: SeerrMedia[],
  enabled: boolean
): UseRecentlyAddedResult {
  const { userData, mediaRefreshVersion } = useContext(DataContext);
  const [results, setResults] = useState<TmdbDiscoverMovieResult[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || movies.length === 0) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = `${userData?.id ?? "anonymous"}:${mediaRefreshVersion}:` + movies.map((movie) => movie.id).join(",");
    const cached = recentlyAddedCache.get(cacheKey);
    if (cached) {
      setResults(cached);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadDetails = async (): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const settled = await Promise.all(
          movies.map(async (movie) => {
            try {
              const details = await TmdbService.getMovieDetails(movie.tmdbId);
              return detailsToDiscoverResult(details);
            } catch {
              return null;
            }
          })
        );
        if (cancelled) {
          return;
        }
        // Deduplicate (different media entries can share a TMDB id).
        const seenIds = new Set<number>();
        const mapped = settled.filter(
          (result): result is TmdbDiscoverMovieResult => {
            if (result === null || seenIds.has(result.id)) {
              return false;
            }
            seenIds.add(result.id);
            return true;
          }
        );
        recentlyAddedCache.set(cacheKey, mapped);
        setResults(mapped);
      } catch (err) {
        if (!cancelled) {
          setError(ErrorHandler.getUserMessage(err));
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadDetails();

    return () => {
      cancelled = true;
    };
  }, [movies, enabled, userData?.id, mediaRefreshVersion]);

  return { results, loading, error };
}
