import { Spinner } from "../../../../components/spinner/spinner";
import type { TmdbMultiSearchResult } from "../../../../state/tmdb";
import { getMediaTypeDisplay, getPosterUrl, getTitle, getYear } from "./utils";

type SearchSectionProps = {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isSearching: boolean;
  searchResults: TmdbMultiSearchResult[];
  onItemSelect: (result: TmdbMultiSearchResult) => void;
};

/**
 * SearchSection component
 * Handles search input and displays search results
 */
export function SearchSection({
  searchQuery,
  onSearchChange,
  isSearching,
  searchResults,
  onItemSelect,
}: SearchSectionProps) {
  return (
    <>
      <div className="add-item-to-list-modal__search">
        <input
          type="text"
          className="add-item-to-list-modal__search-input input-primary"
          placeholder="Search for movies or TV series..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          autoFocus
          aria-label="Search for movies or TV series"
        />
      </div>

      {isSearching && (
        <div className="add-item-to-list-modal__loading">
          <Spinner size="small" variant="dots" />
          <span>Searching...</span>
        </div>
      )}

      {!isSearching && searchResults.length > 0 && (
        <div className="add-item-to-list-modal__results">
          {searchResults.map((result) => (
            <button
              key={`${result.media_type}-${result.id}`}
              type="button"
              className="add-item-to-list-modal__result-item"
              onClick={() => onItemSelect(result)}
              aria-label={`Select ${getTitle(result)}`}
            >
              <img
                src={getPosterUrl(result)}
                alt={getTitle(result) || "No poster"}
                className="add-item-to-list-modal__result-poster"
              />
              <div className="add-item-to-list-modal__result-info">
                <div className="add-item-to-list-modal__result-title">
                  {getTitle(result)}
                </div>
                <div className="add-item-to-list-modal__result-meta">
                  <span>{getMediaTypeDisplay(result)}</span>
                  {getYear(result) && (
                    <>
                      <span>•</span>
                      <span>{getYear(result)}</span>
                    </>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {!isSearching && searchQuery.trim() && searchResults.length === 0 && (
        <div className="add-item-to-list-modal__empty" role="status">
          No results found. Try a different search term.
        </div>
      )}
    </>
  );
}

