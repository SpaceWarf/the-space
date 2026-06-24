import { useCallback, useEffect, useRef, useState } from "react";
import { TmdbService } from "../../../services/tmdb";
import type { DiscoverFilters } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";

/**
 * Return shape for the useDiscover hook.
 */
interface UseDiscoverResult {
  /** The accumulated discover results across all loaded pages */
  results: TmdbDiscoverMovieResult[];
  /** Whether the first page is currently loading */
  loading: boolean;
  /** Whether an additional page is currently loading */
  loadingMore: boolean;
  /** Error message if a discover request failed */
  error: string | null;
  /** Whether more pages are available to load */
  hasMore: boolean;
  /** Loads and appends the next page of results */
  loadMore: () => void;
  /** Re-runs the discover request from the first page */
  reload: () => void;
}

/**
 * Fetches paginated TMDB discover results for the supplied filters, one page
 * (20 results) at a time. The first page loads (and replaces results) whenever
 * the filters change; `loadMore` appends the next page.
 *
 * The caller is expected to keep `filters` referentially stable between
 * unrelated renders (e.g. by storing it in state) so this does not over-fetch.
 *
 * @param filters - The active Discover filters
 * @returns The results, pagination state, and load/reload functions
 */
export function useDiscover(filters: DiscoverFilters): UseDiscoverResult {
  const [results, setResults] = useState<TmdbDiscoverMovieResult[]>([]);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState<number>(0);

  // Incremented per first-page load so stale in-flight responses are dropped.
  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    let cancelled = false;

    const isStale = (): boolean =>
      cancelled || requestId !== requestIdRef.current;

    const loadFirstPage = async (): Promise<void> => {
      setLoading(true);
      setLoadingMore(false);
      setError(null);
      try {
        const response = await TmdbService.discoverMovies(filters, 1);
        if (isStale()) {
          return;
        }
        setResults(response.results);
        setPage(response.page);
        setTotalPages(response.total_pages);
      } catch (err) {
        if (isStale()) {
          return;
        }
        setError(ErrorHandler.getUserMessage(err));
        setResults([]);
        setPage(1);
        setTotalPages(1);
      } finally {
        if (!isStale()) {
          setLoading(false);
        }
      }
    };

    loadFirstPage();

    return () => {
      cancelled = true;
    };
  }, [filters, reloadKey]);

  const hasMore = page < totalPages;

  const loadMore = useCallback((): void => {
    if (loading || loadingMore || page >= totalPages) {
      return;
    }

    const requestId = requestIdRef.current;
    const nextPage = page + 1;

    const loadNextPage = async (): Promise<void> => {
      setLoadingMore(true);
      setError(null);
      try {
        const response = await TmdbService.discoverMovies(filters, nextPage);
        // Discard if the filters changed (new first-page load) meanwhile.
        if (requestId !== requestIdRef.current) {
          return;
        }
        setResults((previous) => {
          const seenIds = new Set(previous.map((item) => item.id));
          const appended = response.results.filter(
            (item) => !seenIds.has(item.id)
          );
          return [...previous, ...appended];
        });
        setPage(response.page);
        setTotalPages(response.total_pages);
      } catch (err) {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setError(ErrorHandler.getUserMessage(err));
      } finally {
        if (requestId === requestIdRef.current) {
          setLoadingMore(false);
        }
      }
    };

    loadNextPage();
  }, [filters, page, totalPages, loading, loadingMore]);

  const reload = useCallback((): void => {
    setReloadKey((previous) => previous + 1);
  }, []);

  return {
    results,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    reload,
  };
}
