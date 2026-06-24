import { useEffect, useMemo, useState } from "react";
import { TmdbService } from "../../../services/tmdb";
import type { TmdbGenre } from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";

/**
 * Module-level caches so each genre list is fetched at most once per session.
 */
const genreCache: Record<"movie" | "tv", TmdbGenre[] | null> = {
  movie: null,
  tv: null,
};

/**
 * Return shape for the useGenres hook.
 */
interface UseGenresResult {
  /** The list of TMDB genres for the media type */
  genres: TmdbGenre[];
  /** Lookup of genre id to genre object */
  genresById: ReadonlyMap<number, TmdbGenre>;
  /** Whether the genre list is currently loading */
  loading: boolean;
  /** Error message if the genre list failed to load */
  error: string | null;
}

/**
 * Loads the TMDB genre list for the given media type (cached for the session)
 * and exposes a convenient id-to-genre lookup map.
 * @param mediaType - Whether to load movie or TV genres (defaults to movie)
 * @returns The genres, lookup map, and loading/error state
 */
export function useGenres(
  mediaType: "movie" | "tv" = "movie"
): UseGenresResult {
  const [genres, setGenres] = useState<TmdbGenre[]>(
    genreCache[mediaType] ?? []
  );
  const [loading, setLoading] = useState<boolean>(
    genreCache[mediaType] === null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const cached = genreCache[mediaType];
    if (cached !== null) {
      setGenres(cached);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;

    const loadGenres = async (): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const fetched =
          mediaType === "tv"
            ? await TmdbService.getTvGenres()
            : await TmdbService.getMovieGenres();
        genreCache[mediaType] = fetched;
        if (!cancelled) {
          setGenres(fetched);
        }
      } catch (err) {
        if (!cancelled) {
          setError(ErrorHandler.getUserMessage(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadGenres();

    return () => {
      cancelled = true;
    };
  }, [mediaType]);

  const genresById = useMemo<ReadonlyMap<number, TmdbGenre>>(() => {
    const map = new Map<number, TmdbGenre>();
    genres.forEach((genre) => map.set(genre.id, genre));
    return map;
  }, [genres]);

  return { genres, genresById, loading, error };
}

/**
 * Backwards-compatible movie-genre hook.
 * @returns Movie genres and loading/error state
 */
export function useMovieGenres(): UseGenresResult {
  return useGenres("movie");
}
