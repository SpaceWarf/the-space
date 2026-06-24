import { useEffect, useMemo, useState } from "react";
import { TmdbService } from "../../../services/tmdb";
import type { TmdbGenre } from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";

/**
 * Module-level cache so the genre list is fetched at most once per session.
 */
let cachedGenres: TmdbGenre[] | null = null;

/**
 * Return shape for the useMovieGenres hook.
 */
interface UseMovieGenresResult {
  /** The list of TMDB movie genres */
  genres: TmdbGenre[];
  /** Lookup of genre id to genre object */
  genresById: ReadonlyMap<number, TmdbGenre>;
  /** Whether the genre list is currently loading */
  loading: boolean;
  /** Error message if the genre list failed to load */
  error: string | null;
}

/**
 * Loads the TMDB movie genre list (cached for the session) and exposes a
 * convenient id-to-genre lookup map.
 * @returns The genres, lookup map, and loading/error state
 */
export function useMovieGenres(): UseMovieGenresResult {
  const [genres, setGenres] = useState<TmdbGenre[]>(cachedGenres ?? []);
  const [loading, setLoading] = useState<boolean>(cachedGenres === null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cachedGenres !== null) {
      return;
    }

    let cancelled = false;

    const loadGenres = async (): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const fetched = await TmdbService.getMovieGenres();
        cachedGenres = fetched;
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
  }, []);

  const genresById = useMemo<ReadonlyMap<number, TmdbGenre>>(() => {
    const map = new Map<number, TmdbGenre>();
    genres.forEach((genre) => map.set(genre.id, genre));
    return map;
  }, [genres]);

  return { genres, genresById, loading, error };
}
