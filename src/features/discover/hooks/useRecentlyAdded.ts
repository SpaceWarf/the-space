import { useEffect, useState } from "react";
import { TmdbService } from "../../../services/tmdb";
import type { PlexLibraryItem } from "../../../state/plex";
import type {
  TmdbDiscoverMovieResult,
  TmdbMovieDetailsResponse,
} from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";

/**
 * Session cache of fetched recently-added results, keyed by the joined set of
 * Plex rating keys, so toggling the view does not re-fetch.
 */
const recentlyAddedCache = new Map<string, TmdbDiscoverMovieResult[]>();

/**
 * Session cache of resolved TMDB ids keyed by Plex rating key (null = no match
 * found), so resolution is not repeated across renders/sessions.
 */
const resolvedIdCache = new Map<string, number | null>();

/**
 * Return shape for the useRecentlyAdded hook.
 */
interface UseRecentlyAddedResult {
  /** TMDB-enriched results for the recently-added Plex movies (newest first) */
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
 * Collects every guid string associated with a Plex item: the top-level `guid`
 * plus the external-id `Guid[]` array returned with `includeGuids=1`. The
 * modern Plex agent stores the real tmdb://, imdb:// (and tvdb://) identifiers
 * in the array rather than in the top-level guid (which is a `plex://` id).
 * @param movie - The Plex library item
 * @returns The combined guid strings, separated by spaces, for matching
 */
function collectGuidStrings(movie: PlexLibraryItem): string {
  const guids = [movie.guid ?? "", ...(movie.Guid ?? []).map((entry) => entry.id)];
  return guids.join(" ");
}

/**
 * Resolves a Plex movie to a TMDB id, trying the most reliable sources first:
 * an explicit tmdbId, a tmdb:// guid (from the includeGuids array or top-level
 * guid), an IMDb id (field or imdb:// guid) via the /find endpoint, then a
 * title+year search as a fuzzy fallback. Resolution is cached per Plex rating
 * key.
 * @param movie - The Plex library item
 * @returns The resolved TMDB id, or null when no match is found
 */
async function resolvePlexTmdbId(
  movie: PlexLibraryItem
): Promise<number | null> {
  if (movie.tmdbId !== undefined) {
    return movie.tmdbId;
  }

  const cached = resolvedIdCache.get(movie.ratingKey);
  if (cached !== undefined) {
    return cached;
  }

  const guids = collectGuidStrings(movie);
  let resolved: number | null = null;

  const tmdbMatch = guids.match(/tmdb:\/\/(\d+)/);
  if (tmdbMatch) {
    resolved = Number.parseInt(tmdbMatch[1], 10);
  } else {
    const imdbMatch = guids.match(/imdb:\/\/(tt\d+)/);
    const imdbId = movie.imdbId ?? (imdbMatch ? imdbMatch[1] : null);
    if (imdbId) {
      resolved = await TmdbService.findByImdbId(imdbId);
    }
    if (resolved === null && movie.title) {
      resolved = await TmdbService.searchMovieByTitleYear(
        movie.title,
        movie.year
      );
    }
  }

  resolvedIdCache.set(movie.ratingKey, resolved);
  return resolved;
}

/**
 * Fetches TMDB data for the supplied recently-added Plex movies so they can be
 * displayed with the standard poster, preserving the input order. Each movie's
 * TMDB id is resolved (by id, guid, IMDb id, or title+year) when not present.
 * Cached per rating-key-set for the session.
 *
 * @param movies - The recently-added Plex movies
 * @param enabled - Whether the recently-added view is active
 * @returns The TMDB results and loading/error state
 */
export function useRecentlyAdded(
  movies: PlexLibraryItem[],
  enabled: boolean
): UseRecentlyAddedResult {
  const [results, setResults] = useState<TmdbDiscoverMovieResult[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || movies.length === 0) {
      setError(null);
      setLoading(false);
      return;
    }

    const cacheKey = movies.map((movie) => movie.ratingKey).join(",");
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
              const tmdbId = await resolvePlexTmdbId(movie);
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
        // Deduplicate (different Plex entries can resolve to the same TMDB id).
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
  }, [movies, enabled]);

  return { results, loading, error };
}
