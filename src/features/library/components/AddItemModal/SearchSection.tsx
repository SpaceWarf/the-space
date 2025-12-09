import { Spinner } from "../../../../components/spinner/spinner";
import { TmdbService } from "../../../../services/tmdb";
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
};

/**
 * SearchSection component
 * Displays search input and results
 */
export function SearchSection({
  searchQuery,
  onSearchChange,
  searchResults,
  isSearching,
  onResultSelect,
}: SearchSectionProps) {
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
          autoFocus
        />
      </div>

      {/* Search Results */}
      {isSearching && (
        <div className="add-item-modal__loading">
          <Spinner size="small" variant="dots" />
          <span>Searching...</span>
        </div>
      )}

      {!isSearching && searchResults.length > 0 && (
        <div className="add-item-modal__results">
          {searchResults.map((result) => (
            <button
              key={`${result.media_type}-${result.id}`}
              type="button"
              className="add-item-modal__result-item"
              onClick={() => onResultSelect(result)}
            >
              <img
                src={
                  result.poster_path
                    ? TmdbService.getImageUrl(result.poster_path)
                    : ""
                }
                alt={result.title || result.name || "No poster"}
                className="add-item-modal__result-poster"
              />
              <div className="add-item-modal__result-info">
                <div className="add-item-modal__result-title">
                  {result.title || result.name}
                </div>
                <div className="add-item-modal__result-meta">
                  <span>
                    {result.media_type === "movie" ? "Movie" : "TV Series"}
                  </span>
                  {(result.release_date || result.first_air_date) && (
                    <>
                      <span>•</span>
                      <span>
                        {new Date(
                          result.release_date ||
                            result.first_air_date ||
                            ""
                        ).getFullYear()}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {!isSearching &&
        searchQuery.trim() &&
        searchResults.length === 0 && (
          <div className="add-item-modal__empty">
            No results found. Try a different search term.
          </div>
        )}
    </>
  );
}

