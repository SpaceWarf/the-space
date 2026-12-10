import { useEffect, useRef } from "react";
import { MediaTile } from "../../../../components/media-tile";
import type { Item } from "../../../../state/item";
import type { DisplayItem } from "../../../../state/mediaDisplay";
import type { TmdbMultiSearchResult } from "../../../../state/tmdb";

/**
 * SearchSection component props
 */
type SearchSectionProps = {
  /** Current search query */
  searchQuery: string;
  /** Search query change handler */
  onSearchChange: (query: string) => void;
  /** Search results */
  searchResults: TmdbMultiSearchResult[];
  /** Whether search is in progress */
  isSearching: boolean;
  /** Handler when a result is selected */
  onResultSelect: (result: TmdbMultiSearchResult) => void;
  /** Current media type filter */
  mediaTypeFilter: "all" | "movie" | "tv";
  /** Media type filter change handler */
  onMediaTypeFilterChange: (filter: "all" | "movie" | "tv") => void;
  /** Trending items to show when query is empty */
  trendingItems: TmdbMultiSearchResult[];
  /** Whether trending items are loading */
  isLoadingTrending: boolean;
  /** Existing items in library for duplicate detection */
  existingItems: Item[];
  /** Ref for search input (for focus management) */
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  /** Whether there are more results to load */
  hasMore: boolean;
  /** Whether more results are loading */
  isLoadingMore: boolean;
  /** Load more handler */
  onLoadMore: () => void;
};

/**
 * Converts a TMDB search result to a DisplayItem for MediaTile rendering
 */
function toDisplayItem(result: TmdbMultiSearchResult): DisplayItem {
  return {
    id: `tmdb-${result.media_type}-${result.id}`,
    tmdbId: result.id,
    title: result.title || result.name || "Unknown",
    posterPath: result.poster_path,
    mediaType: result.media_type === "movie" ? "movie" : "tv",
    releaseDate: result.release_date || result.first_air_date || null,
    runtime: undefined,
    episodeRunTime: undefined,
    genres: [],
    status: "to_watch" as const,
    voteAverage: result.vote_average,
  };
}

/**
 * SearchSection component
 * Displays search input, filter chips, and results
 */
export function SearchSection({
  searchQuery,
  onSearchChange,
  searchResults,
  isSearching,
  onResultSelect,
  mediaTypeFilter,
  onMediaTypeFilterChange,
  trendingItems,
  isLoadingTrending,
  existingItems,
  searchInputRef,
  hasMore,
  isLoadingMore,
  onLoadMore,
}: SearchSectionProps) {
  const resultsRef = useRef<HTMLDivElement>(null);

  // Filter results by media type
  const filteredResults = searchResults.filter((result) => {
    if (mediaTypeFilter === "all") return true;
    return result.media_type === mediaTypeFilter;
  });

  // Filter trending by media type
  const filteredTrending = trendingItems.filter((result) => {
    if (mediaTypeFilter === "all") return true;
    return result.media_type === mediaTypeFilter;
  });

  // Check if a result is in the library
  const isInLibrary = (result: TmdbMultiSearchResult): boolean => {
    return existingItems.some(
      (item) =>
        item.tmdbId === result.id && item.mediaType === result.media_type
    );
  };

  // Handle keyboard navigation in results
  const handleResultsKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") {
      return;
    }
    e.preventDefault();
    const tiles = Array.from(
      resultsRef.current?.querySelectorAll<HTMLElement>(".media-tile") ?? []
    );
    if (tiles.length === 0) return;

    const activeElement = document.activeElement;
    const currentIndex = tiles.indexOf(activeElement as HTMLElement);
    let nextIndex: number;

    if (e.key === "ArrowDown") {
      nextIndex =
        currentIndex < 0 ? 0 : Math.min(currentIndex + 1, tiles.length - 1);
    } else {
      nextIndex =
        currentIndex < 0
          ? tiles.length - 1
          : Math.max(currentIndex - 1, 0);
    }

    tiles[nextIndex]?.focus();
    tiles[nextIndex]?.scrollIntoView({ block: "nearest" });
  };

  // Focus search input on mount
  useEffect(() => {
    searchInputRef.current?.focus();
  }, [searchInputRef]);

  const showTrending = !searchQuery.trim() && !isSearching;
  const showResults = searchQuery.trim() && !isSearching;
  const showEmpty = searchQuery.trim() && !isSearching && filteredResults.length === 0;

  return (
    <>
      {/* Search */}
      <div className="add-item-modal__search">
        <input
          type="text"
          className="add-item-modal__search-input input-primary"
          placeholder="Search for movies or TV series..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          ref={searchInputRef}
          aria-label="Search for movies or TV series"
        />
      </div>

      {/* Media type filter chips */}
      {(showTrending || showResults) && (
        <div className="add-item-modal__filter-chips" role="group" aria-label="Filter by media type">
          <button
            type="button"
            className={`add-item-modal__filter-chip ${
              mediaTypeFilter === "all" ? "add-item-modal__filter-chip--active" : ""
            }`}
            onClick={() => onMediaTypeFilterChange("all")}
          >
            All
          </button>
          <button
            type="button"
            className={`add-item-modal__filter-chip ${
              mediaTypeFilter === "movie" ? "add-item-modal__filter-chip--active" : ""
            }`}
            onClick={() => onMediaTypeFilterChange("movie")}
          >
            Movies
          </button>
          <button
            type="button"
            className={`add-item-modal__filter-chip ${
              mediaTypeFilter === "tv" ? "add-item-modal__filter-chip--active" : ""
            }`}
            onClick={() => onMediaTypeFilterChange("tv")}
          >
            TV Series
          </button>
        </div>
      )}

      {/* Search Results */}
      {isSearching && (
        <div className="add-item-modal__loading">
          <div className="add-item-modal__loading-spinner">
            <div className="add-item-modal__loading-dot" />
            <div className="add-item-modal__loading-dot" />
            <div className="add-item-modal__loading-dot" />
          </div>
          <span>Searching...</span>
        </div>
      )}

      {showResults && filteredResults.length > 0 && (
        <div
          className="add-item-modal__results"
          ref={resultsRef}
          onKeyDown={handleResultsKeyDown}
          aria-label="Search results"
        >
          {filteredResults.map((result) => {
            const displayItem = toDisplayItem(result);
            const inLib = isInLibrary(result);
            return (
              <MediaTile
                key={`${result.media_type}-${result.id}`}
                item={displayItem}
                onClick={() => onResultSelect(result)}
                className={inLib ? "add-item-modal__result-tile--in-library" : ""}
                showRating={true}
                showMeta={true}
              />
            );
          })}
          {hasMore && (
            <button
              type="button"
              className="add-item-modal__load-more"
              onClick={onLoadMore}
              disabled={isLoadingMore}
            >
              {isLoadingMore ? (
                <>
                  <div className="add-item-modal__loading-spinner">
                    <div className="add-item-modal__loading-dot" />
                    <div className="add-item-modal__loading-dot" />
                    <div className="add-item-modal__loading-dot" />
                  </div>
                  <span>Loading...</span>
                </>
              ) : (
                "Load more"
              )}
            </button>
          )}
        </div>
      )}

      {/* Trending items when search is empty */}
      {showTrending && isLoadingTrending && (
        <div className="add-item-modal__loading">
          <div className="add-item-modal__loading-spinner">
            <div className="add-item-modal__loading-dot" />
            <div className="add-item-modal__loading-dot" />
            <div className="add-item-modal__loading-dot" />
          </div>
          <span>Loading trending...</span>
        </div>
      )}

      {showTrending && !isLoadingTrending && filteredTrending.length > 0 && (
        <div className="add-item-modal__trending">
          <h4 className="add-item-modal__trending-title">Trending this week</h4>
          <div className="add-item-modal__trending-grid">
            {filteredTrending.map((result) => {
              const displayItem = toDisplayItem(result);
              return (
                <MediaTile
                  key={`${result.media_type}-${result.id}`}
                  item={displayItem}
                  onClick={() => onResultSelect(result)}
                  showRating={true}
                  showMeta={true}
                />
              );
            })}
          </div>
        </div>
      )}

      {showEmpty && (
        <div className="add-item-modal__empty" role="status">
          <i className="fas fa-search" aria-hidden="true" />
          <p>No results found for &ldquo;{searchQuery}&rdquo;</p>
          <p className="add-item-modal__empty-hint">
            Try a different search term or check the spelling
          </p>
        </div>
      )}
    </>
  );
}