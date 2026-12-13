import { useContext, useMemo } from "react";
import { EmptyState } from "../../../components/empty-state";
import { Skeleton } from "../../../components/skeleton";
import { SortMenu } from "../../../components/sort-menu";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import type {
  DiscoverFilters as DiscoverFiltersState,
  DiscoverFiltersUpdate,
} from "../../../state/discover";
import type { TmdbDiscoverMovieResult } from "../../../state/tmdb";
import type { SortOption } from "../constants";
import { useAddToLibrary } from "../hooks/useAddToLibrary";
import { useDiscover } from "../hooks/useDiscover";
import { useGenres } from "../hooks/useMovieGenres";
import { useInfiniteScroll } from "../hooks/useInfiniteScroll";
import { useLibraryTmdbIds } from "../hooks/useLibraryTmdbIds";
import { DiscoverFilters } from "./DiscoverFilters";
import { DiscoverResults } from "./DiscoverResults";

/**
 * Props for the DiscoverFeedTab component.
 */
interface DiscoverFeedTabProps {
  /** Whether this feed discovers movies or TV series */
  mediaType: "movie" | "tv";
  /** The current filter state */
  filters: DiscoverFiltersState;
  /** Applies the next filter state (value or functional update) on change */
  onFiltersChange: (update: DiscoverFiltersUpdate) => void;
  /** Sort options for the filter panel */
  sortOptions: ReadonlyArray<SortOption>;
  /** Whether to show the Length filter */
  showLength: boolean;
  /** Whether to show the Actor search filter */
  showSearch: boolean;
  /** Whether to show the Language filter */
  showLanguage: boolean;
}

/**
 * A paginated TMDB discover feed (movies or TV) with its own filter panel and
 * infinite scroll. Used by the Movies and TV Series tabs.
 */
export function DiscoverFeedTab({
  mediaType,
  filters,
  onFiltersChange,
  sortOptions,
  showLength,
  showSearch,
  showLanguage,
}: DiscoverFeedTabProps) {
  const { userData } = useContext(DataContext);
  const { genres, genresById, loading: genresLoading } = useGenres(mediaType);
  const {
    results: discoverResults,
    loading,
    loadingMore,
    error,
    hasMore,
    total,
    loadMore,
  } = useDiscover(filters, mediaType);
  const libraryTmdbIds = useLibraryTmdbIds();
  const addToLibrary = useAddToLibrary();

  const results = useMemo<TmdbDiscoverMovieResult[]>(() => {
    return discoverResults.filter(
      (result) => !libraryTmdbIds.has(result.id)
    );
  }, [discoverResults, libraryTmdbIds]);

  const setSentinelRef = useInfiniteScroll(
    loadMore,
    hasMore && !loading && !loadingMore && !error
  );

  /**
   * Sort options shaped for the shared SortMenu ({ id, label }).
   */
  const sortMenuOptions = useMemo(
    () => sortOptions.map((option) => ({ id: option.value, label: option.label })),
    [sortOptions]
  );

  return (
    <>
      <DiscoverFilters
        filters={filters}
        onChange={onFiltersChange}
        genres={genres}
        genresLoading={genresLoading}
        showLength={showLength}
        showSearch={showSearch}
        showLanguage={showLanguage}
      />

      <div className="discover__toolbar">
        {/* Result count for the current filters (TMDB's total_results). A live
            region so screen readers announce filter changes; the empty span keeps
            the region mounted so the announcement lands. */}
        <span className="discover__count" role="status">
          {!loading && !error && total > 0
            ? `${total.toLocaleString()} titles`
            : ""}
        </span>
        <SortMenu
          options={sortMenuOptions}
          value={filters.sortBy}
          onChange={(sortBy) => onFiltersChange({ ...filters, sortBy })}
        />
      </div>

      <div className="discover__results">
        {loading ? (
          <div className="discover__skeleton-grid">
            {[...Array(10)].map((_, i) => (
              <Skeleton key={i} height="280px" />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon="fa-triangle-exclamation"
            title="Couldn't load results"
            description={error}
          />
        ) : results.length === 0 ? (
          discoverResults.length === 0 ? (
            <EmptyState
              icon="fa-film"
              title="No results found"
              description="Try adjusting your filters to widen the search."
            />
          ) : (
            <EmptyState
              icon="fa-check-circle"
              title="You already own everything matching these filters"
              description="Every title TMDB returned for these filters is already in your library. Widen the filters to discover more."
            />
          )
        ) : (
          <DiscoverResults
            key={filters.sortBy}
            results={results}
            genresById={genresById}
            userId={userData?.id ?? ""}
            onAddToLibrary={addToLibrary}
            libraryTmdbIds={libraryTmdbIds}
          />
        )}

        {/* Pagination footer: driven by the unfiltered feed state (hasMore),
            not the post-filter view, so a page whose every title is already in
            the library still offers to load more instead of dead-ending. */}
        {!loading && !error && (hasMore || loadingMore) && (
          <>
            {hasMore && (
              <div
                ref={setSentinelRef}
                className="discover__sentinel"
                aria-hidden="true"
              />
            )}
            {loadingMore && (
              <div className="discover__loading-more">
                <Spinner size="small" variant="dots" />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
