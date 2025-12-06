import { useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import type {
  TmdbEnrichedItem,
  TmdbMovieDetailsResponse,
  TmdbMultiSearchResult,
  TmdbTvSeriesDetailsResponse,
} from "../../../state/tmdb";
import type { Item } from "../../../state/item";
import { TmdbService } from "../../../services/tmdb";
import { formatLanguage } from "../../../utils/language";
import "../styles/add-item-modal.scss";

/**
 * Add item modal props
 */
type AddItemModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** Handler when item is added */
  onAddItem: (item: TmdbEnrichedItem) => Promise<void>;
  /** Existing items in the library to check for duplicates */
  existingItems: Item[];
};

/**
 * Add item modal component
 * Allows searching for items and adding them to the library
 */
export function AddItemModal({
  isOpen,
  onClose,
  onAddItem,
  existingItems,
}: AddItemModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TmdbMultiSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedItem, setSelectedItem] = useState<TmdbEnrichedItem | null>(null);
  const [fullDetails, setFullDetails] = useState<
    TmdbMovieDetailsResponse | TmdbTvSeriesDetailsResponse | null
  >(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);

  /**
   * Handles search with debounce
   */
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      setError(null);
      try {
        const response = await TmdbService.search(searchQuery.trim(), 1);
        // Filter out person results
        const filteredResults = response.results.filter(
          (result): result is TmdbMultiSearchResult =>
            result.media_type === "movie" || result.media_type === "tv"
        );
        setSearchResults(filteredResults);
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to search items";
        setError(errorMessage);
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  /**
   * Check if selected item is a duplicate
   */
  useEffect(() => {
    if (selectedItem) {
      const duplicate = existingItems.find(
        (item) =>
          item.tmdbId === selectedItem.tmdbId &&
          item.mediaType === selectedItem.mediaType
      );
      setIsDuplicate(!!duplicate);
    } else {
      setIsDuplicate(false);
    }
  }, [selectedItem, existingItems]);

  /**
   * Handles item selection
   */
  const handleItemSelect = async (result: TmdbMultiSearchResult) => {
    setIsLoadingDetails(true);
    setError(null);
    setIsDuplicate(false);
    try {
      const enriched = await TmdbService.enrichItem(result);
      setSelectedItem(enriched);

      // Load full details for displaying all metadata
      if (result.media_type === "movie") {
        const movieDetails = await TmdbService.getMovieDetails(result.id);
        setFullDetails(movieDetails);
      } else if (result.media_type === "tv") {
        const tvDetails = await TmdbService.getTvDetails(result.id);
        setFullDetails(tvDetails);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to load item details";
      setError(errorMessage);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  /**
   * Handles add item
   */
  const handleAddItem = async () => {
    if (!selectedItem) {
      return;
    }

    setIsAdding(true);
    setError(null);
    try {
      await onAddItem(selectedItem);
      handleClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to add item";
      setError(errorMessage);
    } finally {
      setIsAdding(false);
    }
  };

  /**
   * Handles modal close
   */
  const handleClose = () => {
    setSearchQuery("");
    setSearchResults([]);
    setSelectedItem(null);
    setFullDetails(null);
    setError(null);
    setIsDuplicate(false);
    onClose();
  };

  /**
   * Formats date for display
   */
  const formatDate = (dateString: string | null | undefined): string => {
    if (!dateString) {
      return "N/A";
    }
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  /**
   * Formats runtime for display
   */
  const formatRuntime = (minutes: number | undefined): string => {
    if (!minutes) {
      return "N/A";
    }
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  /**
   * Formats currency for display
   */
  const formatCurrency = (amount: number | undefined): string => {
    if (!amount || amount === 0) {
      return "N/A";
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="add-item-modal" onClick={handleClose}>
      <div
        className="add-item-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="add-item-modal__header">
          <h2 className="add-item-modal__title">Add Item to Library</h2>
          <button
            type="button"
            className="add-item-modal__close"
            onClick={handleClose}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <div className="add-item-modal__body">
          {/* Error - Display at top */}
          {error && (
            <div className="add-item-modal__error" role="alert">
              {error}
            </div>
          )}

          {/* Duplicate message - Display at top */}
          {isDuplicate && selectedItem && (
            <div className="add-item-modal__success" role="status">
              This {selectedItem.mediaType === "movie" ? "movie" : "TV series"} is already in your library
            </div>
          )}

          {!selectedItem ? (
            <>
              {/* Search */}
              <div className="add-item-modal__search">
                <input
                  type="text"
                  className="add-item-modal__search-input input-primary"
                  placeholder="Search for movies or TV series..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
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
                      onClick={() => handleItemSelect(result)}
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
                          <span>{result.media_type === "movie" ? "Movie" : "TV Series"}</span>
                          {(result.release_date || result.first_air_date) && (
                            <>
                              <span>•</span>
                              <span>
                                {new Date(
                                  result.release_date || result.first_air_date || ""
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

              {!isSearching && searchQuery.trim() && searchResults.length === 0 && (
                <div className="add-item-modal__empty">
                  No results found. Try a different search term.
                </div>
              )}
            </>
          ) : (
            <>
              {/* Selected Item Details */}
              {isLoadingDetails ? (
                <div className="add-item-modal__loading">
                  <Spinner size="small" variant="dots" />
                  <span>Loading details...</span>
                </div>
              ) : (
                <>
                  <div className="add-item-modal__selected">
                    <a
                      href={TmdbService.getTmdbUrl(selectedItem.tmdbId, selectedItem.mediaType)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="add-item-modal__selected-poster-link"
                    >
                      <img
                        src={TmdbService.getImageUrl(selectedItem.posterPath)}
                        alt={selectedItem.title}
                        className="add-item-modal__selected-poster"
                      />
                      <div className="add-item-modal__selected-poster-icon">
                        <i className="fas fa-external-link-alt" />
                      </div>
                    </a>
                    <div className="add-item-modal__selected-info">
                      <h3 className="add-item-modal__selected-title">
                        {selectedItem.title}
                      </h3>
                      {selectedItem.mediaType === "movie" && selectedItem.director && (
                        <p className="add-item-modal__selected-director">
                          Directed by {selectedItem.director}
                        </p>
                      )}
                      {selectedItem.mediaType === "tv" && selectedItem.creator && (
                        <p className="add-item-modal__selected-director">
                          Created by {selectedItem.creator}
                        </p>
                      )}
                      {selectedItem.tagline && (
                        <p className="add-item-modal__selected-tagline">
                          {selectedItem.tagline}
                        </p>
                      )}
                      <p className="add-item-modal__selected-overview">
                        {selectedItem.overview || "No overview available."}
                      </p>
                    </div>
                  </div>

                  {/* Full Metadata Display */}
                  {fullDetails && (
                    <div className="add-item-modal__metadata">
                      <h4 className="add-item-modal__metadata-title">Details</h4>
                      <div className="add-item-modal__metadata-grid">
                        {/* Basic Info */}
                        <div className="add-item-modal__metadata-section">
                          <h5 className="add-item-modal__metadata-section-title">
                            Basic Information
                          </h5>
                          <div className="add-item-modal__metadata-item">
                            <span className="add-item-modal__metadata-label">
                              Release Date:
                            </span>
                            <span className="add-item-modal__metadata-value">
                              {formatDate(selectedItem.releaseDate)}
                            </span>
                          </div>
                          {selectedItem.mediaType === "tv" &&
                            fullDetails &&
                            "first_air_date" in fullDetails && (
                              <div className="add-item-modal__metadata-item">
                                <span className="add-item-modal__metadata-label">
                                  First Air Date:
                                </span>
                                <span className="add-item-modal__metadata-value">
                                  {formatDate(fullDetails.first_air_date)}
                                </span>
                              </div>
                            )}
                          {selectedItem.mediaType === "tv" &&
                            fullDetails &&
                            "last_air_date" in fullDetails &&
                            fullDetails.last_air_date && (
                              <div className="add-item-modal__metadata-item">
                                <span className="add-item-modal__metadata-label">
                                  Last Air Date:
                                </span>
                                <span className="add-item-modal__metadata-value">
                                  {formatDate(fullDetails.last_air_date)}
                                </span>
                              </div>
                            )}
                          <div className="add-item-modal__metadata-item">
                            <span className="add-item-modal__metadata-label">
                              Original Language:
                            </span>
                            <span className="add-item-modal__metadata-value">
                              {formatLanguage(selectedItem.originalLanguage)}
                            </span>
                          </div>
                          {fullDetails &&
                            (("original_title" in fullDetails &&
                              fullDetails.original_title) ||
                              ("original_name" in fullDetails &&
                                fullDetails.original_name)) && (
                              <div className="add-item-modal__metadata-item">
                                <span className="add-item-modal__metadata-label">
                                  Original Title:
                                </span>
                                <span className="add-item-modal__metadata-value">
                                  {"original_title" in fullDetails
                                    ? fullDetails.original_title
                                    : fullDetails.original_name}
                                </span>
                              </div>
                            )}
                          {selectedItem.director && (
                            <div className="add-item-modal__metadata-item">
                              <span className="add-item-modal__metadata-label">
                                Director:
                              </span>
                              <span className="add-item-modal__metadata-value">
                                {selectedItem.director}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Ratings */}
                        <div className="add-item-modal__metadata-section">
                          <h5 className="add-item-modal__metadata-section-title">
                            Ratings & Popularity
                          </h5>
                          <div className="add-item-modal__metadata-item">
                            <span className="add-item-modal__metadata-label">
                              Average Rating:
                            </span>
                            <div className="add-item-modal__rating-display">
                              {selectedItem.voteAverage ? (
                                <>
                                  <span className="add-item-modal__rating-value">
                                    {selectedItem.voteAverage.toFixed(1)}
                                  </span>
                                  <i className="fas fa-star" />
                                </>
                              ) : (
                                <span className="add-item-modal__metadata-value">N/A</span>
                              )}
                            </div>
                          </div>
                          {fullDetails && "vote_count" in fullDetails && (
                            <div className="add-item-modal__metadata-item">
                              <span className="add-item-modal__metadata-label">
                                Vote Count:
                              </span>
                              <span className="add-item-modal__metadata-value">
                                {fullDetails.vote_count.toLocaleString()}
                              </span>
                            </div>
                          )}
                          {fullDetails && "popularity" in fullDetails && (
                            <div className="add-item-modal__metadata-item">
                              <span className="add-item-modal__metadata-label">
                                Popularity:
                              </span>
                              <span className="add-item-modal__metadata-value">
                                {fullDetails.popularity.toFixed(2)}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Runtime/Duration */}
                        <div className="add-item-modal__metadata-section">
                          <h5 className="add-item-modal__metadata-section-title">
                            Duration
                          </h5>
                          {selectedItem.mediaType === "movie" && (
                            <div className="add-item-modal__metadata-item">
                              <span className="add-item-modal__metadata-label">
                                Runtime:
                              </span>
                              <span className="add-item-modal__metadata-value">
                                {formatRuntime(selectedItem.runtime)}
                              </span>
                            </div>
                          )}
                          {selectedItem.mediaType === "tv" && (
                            <>
                              <div className="add-item-modal__metadata-item">
                                <span className="add-item-modal__metadata-label">
                                  Number of Seasons:
                                </span>
                                <span className="add-item-modal__metadata-value">
                                  {selectedItem.numberOfSeasons || "N/A"}
                                </span>
                              </div>
                              <div className="add-item-modal__metadata-item">
                                <span className="add-item-modal__metadata-label">
                                  Number of Episodes:
                                </span>
                                <span className="add-item-modal__metadata-value">
                                  {selectedItem.numberOfEpisodes || "N/A"}
                                </span>
                              </div>
                              {selectedItem.episodeRunTime &&
                                selectedItem.episodeRunTime.length > 0 && (
                                  <div className="add-item-modal__metadata-item">
                                    <span className="add-item-modal__metadata-label">
                                      Episode Runtime:
                                    </span>
                                    <span className="add-item-modal__metadata-value">
                                      {selectedItem.episodeRunTime
                                        .map((rt: number) => formatRuntime(rt))
                                        .join(", ")}
                                    </span>
                                  </div>
                                )}
                              {fullDetails &&
                                "in_production" in fullDetails && (
                                  <div className="add-item-modal__metadata-item">
                                    <span className="add-item-modal__metadata-label">
                                      In Production:
                                    </span>
                                    <span className="add-item-modal__metadata-value">
                                      {fullDetails.in_production ? "Yes" : "No"}
                                    </span>
                                  </div>
                                )}
                            </>
                          )}
                        </div>

                        {/* Genres */}
                        {selectedItem.genres && selectedItem.genres.length > 0 && (
                          <div className="add-item-modal__metadata-section">
                            <h5 className="add-item-modal__metadata-section-title">
                              Genres
                            </h5>
                            <div className="add-item-modal__metadata-genres">
                              {selectedItem.genres.map((genre: { id: number; name: string }) => (
                                <span
                                  key={genre.id}
                                  className="add-item-modal__metadata-genre"
                                >
                                  {genre.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Production Companies */}
                        {fullDetails &&
                          "production_companies" in fullDetails &&
                          fullDetails.production_companies &&
                          fullDetails.production_companies.length > 0 && (
                            <div className="add-item-modal__metadata-section">
                              <h5 className="add-item-modal__metadata-section-title">
                                Production Company
                              </h5>
                              <div className="add-item-modal__metadata-item">
                                <span className="add-item-modal__metadata-value">
                                  {fullDetails.production_companies[0].name}
                                </span>
                              </div>
                            </div>
                          )}

                        {/* Production Countries */}
                        {fullDetails &&
                          "production_countries" in fullDetails &&
                          fullDetails.production_countries &&
                          fullDetails.production_countries.length > 0 && (
                            <div className="add-item-modal__metadata-section">
                              <h5 className="add-item-modal__metadata-section-title">
                                Production Countries
                              </h5>
                              <div className="add-item-modal__metadata-list">
                                {fullDetails.production_countries.map(
                                  (country: { iso_3166_1: string; name: string }) => (
                                    <span
                                      key={country.iso_3166_1}
                                      className="add-item-modal__metadata-list-item"
                                    >
                                      {country.name}
                                    </span>
                                  )
                                )}
                              </div>
                            </div>
                          )}

                        {/* Financials (Movies only) */}
                        {selectedItem.mediaType === "movie" &&
                          fullDetails &&
                          "budget" in fullDetails &&
                          "revenue" in fullDetails && (
                            <div className="add-item-modal__metadata-section">
                              <h5 className="add-item-modal__metadata-section-title">
                                Financials
                              </h5>
                              {fullDetails.budget > 0 && (
                                <div className="add-item-modal__metadata-item">
                                  <span className="add-item-modal__metadata-label">
                                    Budget:
                                  </span>
                                  <span className="add-item-modal__metadata-value">
                                    {formatCurrency(fullDetails.budget)}
                                  </span>
                                </div>
                              )}
                              {fullDetails.revenue > 0 && (
                                <div className="add-item-modal__metadata-item">
                                  <span className="add-item-modal__metadata-label">
                                    Revenue:
                                  </span>
                                  <span className="add-item-modal__metadata-value">
                                    {formatCurrency(fullDetails.revenue)}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}

                        {/* External IDs */}
                        <div className="add-item-modal__metadata-section">
                          <h5 className="add-item-modal__metadata-section-title">
                            External IDs
                          </h5>
                          <div className="add-item-modal__external-ids">
                            <div className="add-item-modal__metadata-item">
                              <span className="add-item-modal__metadata-label">
                                TMDB ID:
                              </span>
                              <a
                                href={TmdbService.getTmdbUrl(
                                  selectedItem.tmdbId,
                                  selectedItem.mediaType
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="add-item-modal__metadata-link"
                              >
                                {selectedItem.tmdbId}
                              </a>
                            </div>
                            {selectedItem.mediaType === "movie" &&
                              selectedItem.imdbId && (
                                <div className="add-item-modal__metadata-item">
                                  <span className="add-item-modal__metadata-label">
                                    IMDb ID:
                                  </span>
                                  <a
                                    href={`https://www.imdb.com/title/${selectedItem.imdbId}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="add-item-modal__metadata-link"
                                  >
                                    {selectedItem.imdbId}
                                  </a>
                                </div>
                              )}
                          </div>
                        </div>

                        {/* Homepage */}
                        {selectedItem.homepage && (
                          <div className="add-item-modal__metadata-section">
                            <h5 className="add-item-modal__metadata-section-title">
                              Links
                            </h5>
                            <div className="add-item-modal__metadata-item">
                              <a
                                href={selectedItem.homepage}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="add-item-modal__metadata-link"
                              >
                                Official Homepage
                              </a>
                            </div>
                          </div>
                        )}

                        {/* TV-specific fields */}
                        {selectedItem.mediaType === "tv" &&
                          fullDetails &&
                          "created_by" in fullDetails &&
                          fullDetails.created_by &&
                          fullDetails.created_by.length > 0 && (
                            <div className="add-item-modal__metadata-section">
                              <h5 className="add-item-modal__metadata-section-title">
                                Created By
                              </h5>
                              <div className="add-item-modal__metadata-list">
                                {fullDetails.created_by.map(
                                  (creator: { id: number; name: string }) => (
                                    <span
                                      key={creator.id}
                                      className="add-item-modal__metadata-list-item"
                                    >
                                      {creator.name}
                                    </span>
                                  )
                                )}
                              </div>
                            </div>
                          )}

                        {selectedItem.mediaType === "tv" &&
                          fullDetails &&
                          "networks" in fullDetails &&
                          fullDetails.networks &&
                          fullDetails.networks.length > 0 && (
                            <div className="add-item-modal__metadata-section">
                              <h5 className="add-item-modal__metadata-section-title">
                                Networks
                              </h5>
                              <div className="add-item-modal__metadata-list">
                                {fullDetails.networks.map(
                                  (network: { id: number; name: string }) => (
                                    <span
                                      key={network.id}
                                      className="add-item-modal__metadata-list-item"
                                    >
                                      {network.name}
                                    </span>
                                  )
                                )}
                              </div>
                            </div>
                          )}

                      </div>
                    </div>
                  )}

                </>
              )}
            </>
          )}
        </div>

        {/* Actions - Sticky at bottom */}
        {selectedItem && !isLoadingDetails && (
          <div className="add-item-modal__actions">
            <button
              type="button"
              className="add-item-modal__cancel btn-secondary"
              onClick={() => {
                setSelectedItem(null);
                setFullDetails(null);
              }}
              disabled={isAdding}
            >
              Back
            </button>
            <button
              type="button"
              className="add-item-modal__add btn-primary"
              onClick={handleAddItem}
              disabled={isAdding || isDuplicate}
            >
              {isAdding ? (
                <>
                  <Spinner size="small" variant="dots" />
                  <span>Adding...</span>
                </>
              ) : (
                "Add to Library"
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

