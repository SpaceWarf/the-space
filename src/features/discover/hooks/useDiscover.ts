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
  /** The full candidate pool (up to DISCOVER_MAX_PAGES x 20 results) */
  results: TmdbDiscoverMovieResult[];
  /** Whether the candidate pool is currently loading */
  loading: boolean;
  /** Error message if a discover request failed */
  error: string | null;
  /** Re-runs the discover request */
  reload: () => void;
}

/**
 * Fetches a fixed-size candidate pool from TMDB discover (the first
 * DISCOVER_MAX_PAGES pages) for the supplied filters, deduplicated by id.
 *
 * The whole pool is fetched up front so it can be ranked once and displayed
 * without pagination, which keeps personalized ordering stable (no "load more"
 * re-rank jumbling). Re-fetches whenever the filters change.
 *
 * The caller is expected to keep `filters` referentially stable between
 * unrelated renders (e.g. by storing it in state) so this does not over-fetch.
 *
 * @param filters - The active Discover filters
 * @returns The candidate pool and loading/error state plus a reload function
 */
export function useDiscover(filters: DiscoverFilters): UseDiscoverResult {
  const [results, setResults] = useState<TmdbDiscoverMovieResult[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState<number>(0);

  // Incremented per load so stale in-flight responses can be discarded.
  const requestIdRef = useRef<number>(0);

  useEffect(() => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    let cancelled = false;

    const isStale = (): boolean =>
      cancelled || requestId !== requestIdRef.current;

    /**
     * Deduplicates results by TMDB id, preserving order.
     * @param items - The combined results across pages
     * @returns The deduplicated results
     */
    const dedupe = (
      items: TmdbDiscoverMovieResult[]
    ): TmdbDiscoverMovieResult[] => {
      const seenIds = new Set<number>();
      const deduped: TmdbDiscoverMovieResult[] = [];
      items.forEach((item) => {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          deduped.push(item);
        }
      });
      return deduped;
    };

    const loadPool = async (): Promise<void> => {
      setLoading(true);
      setError(null);
      try {
        const firstPage = await TmdbService.discoverMovies(filters, 1);
        if (isStale()) {
          return;
        }

        const pagesToFetch = Math.min(
          DISCOVER_MAX_PAGES,
          firstPage.total_pages
        );

        let combined = [...firstPage.results];
        if (pagesToFetch > 1) {
          const remaining = await Promise.all(
            Array.from({ length: pagesToFetch - 1 }, (_unused, index) =>
              TmdbService.discoverMovies(filters, index + 2)
            )
          );
          if (isStale()) {
            return;
          }
          remaining.forEach((page) => {
            combined = combined.concat(page.results);
          });
        }

        setResults(dedupe(combined));
      } catch (err) {
        if (isStale()) {
          return;
        }
        setError(ErrorHandler.getUserMessage(err));
        setResults([]);
      } finally {
        if (!isStale()) {
          setLoading(false);
        }
      }
    };

    loadPool();

    return () => {
      cancelled = true;
    };
  }, [filters, reloadKey]);

  const reload = useCallback((): void => {
    setReloadKey((previous) => previous + 1);
  }, []);

  return { results, loading, error, reload };
}
