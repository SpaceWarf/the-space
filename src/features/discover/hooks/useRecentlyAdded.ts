import { useContext, useEffect, useState } from "react";
import { DataContext } from "../../../contexts/DataContext";
import { TmdbService } from "../../../services/tmdb";
import type { SeerrMedia } from "../../../state/seerr";
import type {
  TmdbDiscoverMovieResult,
  TmdbMovieDetailsResponse,
  TmdbTvSeriesDetailsResponse,
} from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";
import { recentDetailsCache as recentlyAddedCache } from "../../../utils/recentlyAddedCache";

/**
 * Return shape for the useRecentlyAdded hook.
 */
interface UseRecentlyAddedResult {
  /** TMDB-enriched results for the recently-added Seerr movies and TV shows (newest first) */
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
 * Maps a TMDB TV series details response into the discover-result shape used by
 * the shared results grid, flagged as TV (`mediaType: "tv"`).
 *
 * The series' `episode_run_time` is deliberately not collapsed into the
 * result's `runtime`: a typical episode length is not a movie runtime, and the
 * Length filter intentionally has no effect on entries without one (the same
 * behavior the Recommendations tab already documents).
 *
 * @param details - The TMDB TV series details
 * @returns The equivalent discover result, marked as TV
 */
function tvDetailsToDiscoverResult(
  details: TmdbTvSeriesDetailsResponse
): TmdbDiscoverMovieResult {
  return {
    id: details.id,
    title: details.name,
    original_title: details.original_name,
    overview: details.overview,
    poster_path: details.poster_path,
    backdrop_path: details.backdrop_path,
    release_date: details.first_air_date,
    vote_average: details.vote_average,
    vote_count: details.vote_count,
    popularity: details.popularity,
    genre_ids: details.genres.map((genre) => genre.id),
    original_language: details.original_language,
    adult: details.adult,
    video: false,
    mediaType: "tv",
  };
}

/**
 * Fetches TMDB data for the supplied recently-added Seerr movies and TV shows
 * so they can be displayed with the standard poster, preserving input order
 * and caching per media-ID set for the session.
 *
 * @param entries - The recently-added Seerr movies and TV shows
 * @param enabled - Whether the recently-added view is active
 * @returns The TMDB results and loading/error state
 */
export function useRecentlyAdded(
  entries: SeerrMedia[],
  enabled: boolean
): UseRecentlyAddedResult {
  const { userData, mediaRefreshVersion } = useContext(DataContext);
  const [results, setResults] = useState<TmdbDiscoverMovieResult[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || entries.length === 0) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = `${userData?.id ?? "anonymous"}:${mediaRefreshVersion}:` + entries.map((entry) => entry.id).join(",");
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
          entries.map(async (entry) => {
            try {
              // TV entries use the TV details endpoint; the result is flagged
              // mediaType: "tv" so the grid renders it as a series.
              const details =
                entry.mediaType === "tv"
                  ? tvDetailsToDiscoverResult(
                      await TmdbService.getTvDetails(entry.tmdbId)
                    )
                  : detailsToDiscoverResult(
                      await TmdbService.getMovieDetails(entry.tmdbId)
                    );
              return details;
            } catch {
              return null;
            }
          })
        );
        if (cancelled) {
          return;
        }
        // Deduplicate (different media entries can share a TMDB id). The key
        // includes the media type: TMDB ids are not unique across movie and TV.
        const seenKeys = new Set<string>();
        const mapped = settled.filter(
          (result): result is TmdbDiscoverMovieResult => {
            if (result === null) {
              return false;
            }
            const key = `${result.mediaType ?? "movie"}:${result.id}`;
            if (seenKeys.has(key)) {
              return false;
            }
            seenKeys.add(key);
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
  }, [entries, enabled, userData?.id, mediaRefreshVersion]);

  return { results, loading, error };
}
