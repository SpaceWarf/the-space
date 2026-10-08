import { useContext, useEffect, useState } from "react";
import { DataContext } from "../../../contexts/DataContext";
import { TmdbService } from "../../../services/tmdb";
import type { JellyfinLibraryItem } from "../../../state/jellyfin";
import type {
  TmdbDiscoverMovieResult,
  TmdbMovieDetailsResponse,
} from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";
import { recentDetailsCache as recentlyAddedCache, resolvedMovieIdsCache as resolvedIdCache } from "../../../utils/jellyfinCache";

/**
 * Session cache of fetched recently-added results, keyed by the joined set of
 * Jellyfin rating keys, so toggling the view does not re-fetch.
 */

/**
 * Session cache of resolved TMDB ids keyed by Jellyfin rating key (null = no match
 * found), so resolution is not repeated across renders/sessions.
 */

/**
 * Return shape for the useRecentlyAdded hook.
 */
interface UseRecentlyAddedResult {
  /** TMDB-enriched results for the recently-added Jellyfin movies (newest first) */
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
 * Resolves a Jellyfin movie to a TMDB id, trying the most reliable sources first:
 * an explicit TMDB ID, an IMDb lookup, then title/year search.
 * @param movie - The Jellyfin library item
 * @returns The resolved TMDB id, or null when no match is found
 */
async function resolveJellyfinTmdbId(
  movie: JellyfinLibraryItem,
  cachePrefix: string,
): Promise<number | null> {
  if (movie.tmdbId !== undefined) {
    return movie.tmdbId;
  }

  const idKey: string = `${cachePrefix}:${movie.id}`;
  const cached = resolvedIdCache.get(idKey);
  if (cached !== undefined) {
    return cached;
  }

  let resolved: number | null = null;
  if (movie.imdbId) resolved = await TmdbService.findByImdbId(movie.imdbId);
  if (resolved === null && movie.title) resolved = await TmdbService.searchMovieByTitleYear(movie.title, movie.year);

  resolvedIdCache.set(idKey, resolved);
  return resolved;
}

/**
 * Fetches TMDB data for the supplied recently-added Jellyfin movies so they can be
 * displayed with the standard poster, preserving the input order. Each movie's
 * TMDB id is resolved (by id, guid, IMDb id, or title+year) when not present.
 * Cached per rating-key-set for the session.
 *
 * @param movies - The recently-added Jellyfin movies
 * @param enabled - Whether the recently-added view is active
 * @returns The TMDB results and loading/error state
 */
export function useRecentlyAdded(
  movies: JellyfinLibraryItem[],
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
               const tmdbId = await resolveJellyfinTmdbId(movie, cacheKey);
              if (tmdbId === null) {
                return null;
              }
              const details = await TmdbService.getMovieDetails(tmdbId);
              return detailsToDiscoverResult(details);
            } catch {
              return null;
            }
          })
        );
        if (cancelled) {
          return;
        }
        // Deduplicate (different Jellyfin entries can resolve to the same TMDB id).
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
