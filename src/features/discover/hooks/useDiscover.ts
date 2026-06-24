import { useCallback, useEffect, useRef, useState } from "react";
import { TmdbService } from "../../../services/tmdb";
import type { DiscoverFilters } from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import { ErrorHandler } from "../../../utils/errorHandler";
import { DISCOVER_MAX_PAGES } from "../constants";

/**
 * Return shape for the useDiscover hook.
 */
interface UseDiscoverResult {
  /**
   * Results grouped by load batch. The first batch is the initial preload; each
   * subsequent batch is appended via loadMore. Callers should rank each batch
   * independently and concatenate so already-displayed batches never reorder.
   */
  batches: TmdbDiscoverMovieResult[][];
  /** Whether the first batch is currently loading */
  loading: boolean;
  /** Whether an additional batch is currently loading */
  loadingMore: boolean;
  /** Error message if a discover request failed */
  error: string | null;
  /** Whether more pages are available to load */
  hasMore: boolean;
  /** Loads and appends the next batch of results */
  loadMore: () => void;
  /** Re-runs the discover request from the first batch */
  reload: () => void;
}

/**
 * Number of TMDB pages fetched per batch (preload and each "load more").
 */
const PAGES_PER_BATCH = DISCOVER_MAX_PAGES;

/**
 * Deduplicates results by TMDB id, optionally against a set of already-seen ids.
 * @param items - The results to dedupe
 * @param seenIds - Ids already displayed in earlier batches
 * @returns The deduplicated results
 */
function dedupe(
  items: TmdbDiscoverMovieResult[],
  seenIds: ReadonlySet<number>
): TmdbDiscoverMovieResult[] {
  const localSeen = new Set<number>(seenIds);
  const deduped: TmdbDiscoverMovieResult[] = [];
  items.forEach((item) => {
    if (!localSeen.has(item.id)) {
      localSeen.add(item.id);
      deduped.push(item);
    }
  });
  return deduped;
}

/**
 * Fetches a contiguous range of TMDB discover pages in parallel and flattens
 * their results in page order.
 * @param filters - The active Discover filters
 * @param startPage - First page to fetch (inclusive)
 * @param endPage - Last page to fetch (inclusive)
 * @returns The combined results across the page range
 */
async function fetchPageRange(
  filters: DiscoverFilters,
  startPage: number,
  endPage: number
): Promise<TmdbDiscoverMovieResult[]> {
  const pageNumbers = Array.from(
    { length: endPage - startPage + 1 },
    (_unused, index) => startPage + index
  );
  const pages = await Promise.all(
    pageNumbers.map((pageNumber) =>
      TmdbService.discoverMovies(filters, pageNumber)
    )
  );
  return pages.flatMap((page) => page.results);
}

/**
 * Fetches TMDB discover results in batches of PAGES_PER_BATCH pages. The first
 * batch loads when the filters change; `loadMore` appends further batches.
 *
 * The caller is expected to keep `filters` referentially stable between
 * unrelated renders (e.g. by storing it in state) so this does not over-fetch.
 *
 * @param filters - The active Discover filters
 * @returns The batched results, pagination state, and load/reload functions
 */
export function useDiscover(filters: DiscoverFilters): UseDiscoverResult {
  const [batches, setBatches] = useState<TmdbDiscoverMovieResult[][]>([]);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [nextPage, setNextPage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState<number>(0);

  // Incremented per first-batch load so stale in-flight responses are dropped.
  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    let cancelled = false;

    const isStale = (): boolean =>
      cancelled || requestId !== requestIdRef.current;

    const loadFirstBatch = async (): Promise<void> => {
      setLoading(true);
      setLoadingMore(false);
      setError(null);
      try {
        const firstPage = await TmdbService.discoverMovies(filters, 1);
        if (isStale()) {
          return;
        }

        const lastPage = Math.min(PAGES_PER_BATCH, firstPage.total_pages);
        let combined = [...firstPage.results];
        if (lastPage > 1) {
          const remaining = await fetchPageRange(filters, 2, lastPage);
          if (isStale()) {
            return;
          }
          combined = combined.concat(remaining);
        }

        setBatches([dedupe(combined, new Set())]);
        setTotalPages(firstPage.total_pages);
        setNextPage(lastPage + 1);
      } catch (err) {
        if (isStale()) {
          return;
        }
        setError(ErrorHandler.getUserMessage(err));
        setBatches([]);
        setTotalPages(1);
        setNextPage(1);
      } finally {
        if (!isStale()) {
          setLoading(false);
        }
      }
    };

    loadFirstBatch();

    return () => {
      cancelled = true;
    };
  }, [filters, reloadKey]);

  const hasMore = nextPage <= totalPages;

  const loadMore = useCallback((): void => {
    if (loading || loadingMore || nextPage > totalPages) {
      return;
    }

    const requestId = requestIdRef.current;
    const startPage = nextPage;
    const endPage = Math.min(startPage + PAGES_PER_BATCH - 1, totalPages);

    const loadNextBatch = async (): Promise<void> => {
      setLoadingMore(true);
      setError(null);
      try {
        const fetched = await fetchPageRange(filters, startPage, endPage);
        // Discard if the filters changed (new first-batch load) meanwhile.
        if (requestId !== requestIdRef.current) {
          return;
        }
        setBatches((previous) => {
          const seenIds = new Set<number>(
            previous.flat().map((item) => item.id)
          );
          const batch = dedupe(fetched, seenIds);
          return [...previous, batch];
        });
        setNextPage(endPage + 1);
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

    loadNextBatch();
  }, [filters, nextPage, totalPages, loading, loadingMore]);

  const reload = useCallback((): void => {
    setReloadKey((previous) => previous + 1);
  }, []);

  return {
    batches,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    reload,
  };
}
