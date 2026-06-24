import { useContext, useMemo, useState } from "react";
import { EmptyState } from "../../components/empty-state";
import { Spinner } from "../../components/spinner/spinner";
import { DataContext } from "../../contexts/DataContext";
import {
  DEFAULT_DISCOVER_FILTERS,
  DiscoverFilters,
  DiscoverResults,
  useDiscover,
  useInfiniteScroll,
  useMovieGenres,
} from "../../features/discover";
import { FirestoreService } from "../../services/firestore";
import { TmdbService } from "../../services/tmdb";
import type { DiscoverFilters as DiscoverFiltersState } from "../../state/discover";
import type { Item } from "../../state/item";
import type { TmdbDiscoverMovieResult } from "../../state/tmdb";
import { PageWrapper } from "../page-wrapper";
import "./discover.scss";

/**
 * Discover page component.
 *
 * Lets the user browse movies via TMDB filters, with paginated results and the
 * ability to add a movie to their library. Films already in the library are
 * excluded from the feed.
 */
export function Discover() {
  const { userData, items, refreshItems } = useContext(DataContext);
  const [filters, setFilters] = useState<DiscoverFiltersState>(
    DEFAULT_DISCOVER_FILTERS
  );

  const { genres, genresById, loading: genresLoading } = useMovieGenres();
  const {
    results: discoverResults,
    loading: discoverLoading,
    loadingMore,
    error: discoverError,
    hasMore,
    loadMore,
  } = useDiscover(filters);

  /**
   * TMDB ids already present in the user's library (excluded from the feed).
   */
  const libraryTmdbIds = useMemo<Set<number>>(() => {
    return new Set(items.map((item) => item.tmdbId));
  }, [items]);

  /**
   * Discover results across all loaded batches (in TMDB order), excluding films
   * already in the user's library.
   */
  const results = useMemo<TmdbDiscoverMovieResult[]>(() => {
    return discoverResults.filter(
      (result) => !libraryTmdbIds.has(result.id)
    );
  }, [discoverResults, libraryTmdbIds]);

  /**
   * Sentinel for infinite scroll: loads the next page when scrolled near the
   * bottom while more results remain.
   */
  const sentinelRef = useInfiniteScroll(
    loadMore,
    hasMore && !discoverLoading && !discoverError
  );

  /**
   * Adds a discovered movie to the user's library by enriching it from TMDB.
   * @param tmdbId - The movie's TMDB id
   * @param mediaType - The media type (always "movie" for Discover)
   */
  const handleAddToLibrary = async (
    tmdbId: number,
    mediaType: "movie" | "tv"
  ): Promise<void> => {
    if (!userData) {
      throw new Error("User not authenticated");
    }
    const enrichedItem = await TmdbService.enrichItemFromId(tmdbId, mediaType);
    const itemData: Omit<
      Item,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    > = {
      ...enrichedItem,
      status: "to_watch",
    };
    await FirestoreService.createItem(userData.id, itemData);
    await refreshItems();
  };

  /**
   * Renders the results region based on loading/error/empty/data state.
   * @returns The results content
   */
  const renderResults = (): React.ReactNode => {
    if (discoverLoading) {
      return <Spinner size="large" text="Finding movies..." centered />;
    }

    if (discoverError) {
      return (
        <EmptyState
          icon="fa-triangle-exclamation"
          title="Couldn't load movies"
          description={discoverError}
        />
      );
    }

    if (results.length === 0) {
      return (
        <EmptyState
          icon="fa-film"
          title="No movies found"
          description="Try adjusting your filters to widen the search."
        />
      );
    }

    return (
      <DiscoverResults
        results={results}
        genresById={genresById}
        userId={userData?.id ?? ""}
        onAddToLibrary={handleAddToLibrary}
      />
    );
  };

  return (
    <PageWrapper>
      <div className="discover">
        <div className="discover-header">
          <div className="discover-header__heading">
            <h1 className="discover-header__title">Discover</h1>
            <p className="discover-header__subtitle">Find movies to watch</p>
          </div>
        </div>

        <DiscoverFilters
          filters={filters}
          onChange={setFilters}
          genres={genres}
          genresLoading={genresLoading}
        />

        <div className="discover__results">
          {renderResults()}
          {!discoverLoading && !discoverError && results.length > 0 && (
            <>
              {hasMore && (
                <div ref={sentinelRef} className="discover__sentinel" aria-hidden="true" />
              )}
              {loadingMore && (
                <div className="discover__loading-more">
                  <Spinner size="small" variant="dots" />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </PageWrapper>
  );
}
