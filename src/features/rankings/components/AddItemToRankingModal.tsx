import { useContext, useEffect, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { AuthContext } from "../../../contexts/AuthContext";
import { FirestoreService } from "../../../services/firestore";
import { TmdbService } from "../../../services/tmdb";
import { formatLanguage } from "../../../utils/language";
import type {
  TmdbEnrichedItem,
  TmdbMovieDetailsResponse,
  TmdbMultiSearchResult,
  TmdbTvSeriesDetailsResponse,
} from "../../../state/tmdb";
import type { Ranking } from "../../../state/ranking";
import { useLibraryItems } from "../../library";
import "../styles/add-item-to-ranking-modal.scss";

type AddItemToRankingModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** The ranking to add items to */
  ranking: Ranking | null;
  /** Handler when item is added */
  onItemAdded: () => Promise<void>;
};

/**
 * AddItemToRankingModal component
 * Modal for adding items to a ranking
 * If item is not in library, it will be added to library first
 */
export function AddItemToRankingModal({
  isOpen,
  onClose,
  ranking,
  onItemAdded,
}: AddItemToRankingModalProps) {
  const { user } = useContext(AuthContext);
  const { items, refreshItems } = useLibraryItems();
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
  const [isAlreadyInRanking, setIsAlreadyInRanking] = useState(false);
  const [isInLibrary, setIsInLibrary] = useState(false);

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
   * Check if selected item is already in ranking or library
   */
  useEffect(() => {
    if (selectedItem && ranking) {
      const inRanking =
        ranking.tmdbIds.includes(selectedItem.tmdbId) ||
        (ranking.unrankedTmdbIds?.includes(selectedItem.tmdbId) ?? false);
      setIsAlreadyInRanking(inRanking);

      const inLibrary = items.some(
        (item) =>
          item.tmdbId === selectedItem.tmdbId &&
          item.mediaType === selectedItem.mediaType
      );
      setIsInLibrary(inLibrary);
    } else {
      setIsAlreadyInRanking(false);
      setIsInLibrary(false);
    }
  }, [selectedItem, ranking, items]);

  /**
   * Handles item selection
   */
  const handleItemSelect = async (result: TmdbMultiSearchResult) => {
    setIsLoadingDetails(true);
    setError(null);
    setIsAlreadyInRanking(false);
    setIsInLibrary(false);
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
   * Handles adding item to ranking
   */
  const handleAddItem = async () => {
    if (!selectedItem || !ranking || !user) {
      return;
    }

    if (isAlreadyInRanking) {
      setError("Item is already in the ranking");
      return;
    }

    setIsAdding(true);
    setError(null);
    try {
      // If item is not in library, add it first
      if (!isInLibrary) {
        await FirestoreService.createItem(user.uid, {
          ...selectedItem,
          status: "to_watch" as const,
        });
        await refreshItems();
      }

      // Add item to ranking's unranked list
      await FirestoreService.updateRanking(ranking.id, {
        unrankedTmdbIds: [...(ranking.unrankedTmdbIds || []), selectedItem.tmdbId],
      });

      await onItemAdded();
      handleClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to add item to ranking";
      setError(errorMessage);
    } finally {
      setIsAdding(false);
    }
  };

  /**
   * Handles modal close
   */
  const handleClose = () => {
    if (isAdding) {
      return;
    }
    setSearchQuery("");
    setSearchResults([]);
    setSelectedItem(null);
    setFullDetails(null);
    setError(null);
    setIsAlreadyInRanking(false);
    setIsInLibrary(false);
    onClose();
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
    <div className="add-item-to-ranking-modal" onClick={handleClose}>
      <div
        className="add-item-to-ranking-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="add-item-to-ranking-modal__header">
          <h2 className="add-item-to-ranking-modal__title">Add Item to Ranking</h2>
          <button
            type="button"
            className="add-item-to-ranking-modal__close"
            onClick={handleClose}
            disabled={isAdding}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <div className="add-item-to-ranking-modal__body">
          {/* Error - Display at top */}
          {error && (
            <div className="add-item-to-ranking-modal__error" role="alert">
              {error}
            </div>
          )}

          {/* Already in ranking message */}
          {isAlreadyInRanking && selectedItem && (
            <div className="add-item-to-ranking-modal__success" role="status">
              This {selectedItem.mediaType === "movie" ? "movie" : "TV series"} is
              already in the ranking
            </div>
          )}

          {/* Not in library message */}
          {!isInLibrary && !isAlreadyInRanking && selectedItem && (
            <div className="add-item-to-ranking-modal__success" role="status">
              This item is not in your library. Adding it to the ranking will also
              add it to your library.
            </div>
          )}

          {!selectedItem ? (
            <>
              {/* Search */}
              <div className="add-item-to-ranking-modal__search">
                <input
                  type="text"
                  className="add-item-to-ranking-modal__search-input input-primary"
                  placeholder="Search for movies or TV series..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                />
              </div>

              {/* Search Results */}
              {isSearching && (
                <div className="add-item-to-ranking-modal__loading">
                  <Spinner size="small" variant="dots" />
                  <span>Searching...</span>
                </div>
              )}

              {!isSearching && searchResults.length > 0 && (
                <div className="add-item-to-ranking-modal__results">
                  {searchResults.map((result) => (
                    <button
                      key={`${result.media_type}-${result.id}`}
                      type="button"
                      className="add-item-to-ranking-modal__result-item"
                      onClick={() => handleItemSelect(result)}
                    >
                      <img
                        src={
                          result.poster_path
                            ? TmdbService.getImageUrl(result.poster_path)
                            : ""
                        }
                        alt={result.title || result.name || "No poster"}
                        className="add-item-to-ranking-modal__result-poster"
                      />
                      <div className="add-item-to-ranking-modal__result-info">
                        <div className="add-item-to-ranking-modal__result-title">
                          {result.title || result.name}
                        </div>
                        <div className="add-item-to-ranking-modal__result-meta">
                          <span>
                            {result.media_type === "movie" ? "Movie" : "TV Series"}
                          </span>
                          {(result.release_date || result.first_air_date) && (
                            <>
                              <i className="fas fa-circle add-item-to-ranking-modal__result-dot" />
                              <span>
                                {(result.release_date || result.first_air_date)?.substring(
                                  0,
                                  4
                                )}
                              </span>
                            </>
                          )}
                          {result.vote_average && result.vote_average > 0 && (
                            <>
                              <i className="fas fa-circle add-item-to-ranking-modal__result-dot" />
                              <span>
                                <i className="fas fa-star" />{" "}
                                {result.vote_average.toFixed(1)}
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
                <div className="add-item-to-ranking-modal__empty">
                  No results found for "{searchQuery}"
                </div>
              )}
            </>
          ) : (
            <>
              {/* Selected Item Details */}
              {isLoadingDetails ? (
                <div className="add-item-to-ranking-modal__loading">
                  <Spinner size="small" variant="dots" />
                  <span>Loading details...</span>
                </div>
              ) : (
                <>
                  <div className="add-item-to-ranking-modal__selected">
                    <a
                      href={TmdbService.getTmdbUrl(
                        selectedItem.tmdbId,
                        selectedItem.mediaType
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="add-item-to-ranking-modal__selected-poster-link"
                    >
                      <img
                        src={TmdbService.getImageUrl(selectedItem.posterPath)}
                        alt={selectedItem.title}
                        className="add-item-to-ranking-modal__selected-poster"
                      />
                      <div className="add-item-to-ranking-modal__selected-poster-icon">
                        <i className="fas fa-external-link-alt" />
                      </div>
                    </a>
                    <div className="add-item-to-ranking-modal__selected-info">
                      <h3 className="add-item-to-ranking-modal__selected-title">
                        {selectedItem.title}
                      </h3>
                      {fullDetails && (
                        <>
                          {(selectedItem.director ||
                            (fullDetails as TmdbTvSeriesDetailsResponse).created_by?.[0]) && (
                            <p className="add-item-to-ranking-modal__selected-director">
                              {selectedItem.mediaType === "movie"
                                ? `Directed by ${selectedItem.director}`
                                : `Created by ${(fullDetails as TmdbTvSeriesDetailsResponse).created_by?.[0]?.name || "Unknown"}`}
                            </p>
                          )}
                          {fullDetails.tagline && (
                            <p className="add-item-to-ranking-modal__selected-tagline">
                              {fullDetails.tagline}
                            </p>
                          )}
                          {fullDetails.overview && (
                            <p className="add-item-to-ranking-modal__selected-overview">
                              {fullDetails.overview}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Metadata */}
                  {fullDetails && (
                    <div className="add-item-to-ranking-modal__metadata">
                      <h4 className="add-item-to-ranking-modal__metadata-title">
                        Metadata
                      </h4>
                      <div className="add-item-to-ranking-modal__metadata-grid">
                        {/* General Info */}
                        <div className="add-item-to-ranking-modal__metadata-section">
                          <h5 className="add-item-to-ranking-modal__metadata-section-title">
                            General Info
                          </h5>
                          <div className="add-item-to-ranking-modal__metadata-list">
                            <div className="add-item-to-ranking-modal__metadata-item">
                              <span className="add-item-to-ranking-modal__metadata-label">
                                Release Date
                              </span>
                              <span className="add-item-to-ranking-modal__metadata-value">
                                {selectedItem.releaseDate || "N/A"}
                              </span>
                            </div>
                            {selectedItem.mediaType === "movie" &&
                              (fullDetails as TmdbMovieDetailsResponse).runtime && (
                                <div className="add-item-to-ranking-modal__metadata-item">
                                  <span className="add-item-to-ranking-modal__metadata-label">
                                    Runtime
                                  </span>
                                  <span className="add-item-to-ranking-modal__metadata-value">
                                    {(fullDetails as TmdbMovieDetailsResponse).runtime} min
                                  </span>
                                </div>
                              )}
                            {selectedItem.mediaType === "tv" &&
                              (fullDetails as TmdbTvSeriesDetailsResponse)
                                .episode_run_time &&
                              (fullDetails as TmdbTvSeriesDetailsResponse)
                                .episode_run_time.length > 0 && (
                                <div className="add-item-to-ranking-modal__metadata-item">
                                  <span className="add-item-to-ranking-modal__metadata-label">
                                    Avg. Episode Runtime
                                  </span>
                                  <span className="add-item-to-ranking-modal__metadata-value">
                                    {(fullDetails as TmdbTvSeriesDetailsResponse)
                                      .episode_run_time[0]}{" "}
                                    min
                                  </span>
                                </div>
                              )}
                            <div className="add-item-to-ranking-modal__metadata-item">
                              <span className="add-item-to-ranking-modal__metadata-label">
                                Language
                              </span>
                              <span className="add-item-to-ranking-modal__metadata-value">
                                {formatLanguage(selectedItem.originalLanguage)}
                              </span>
                            </div>
                            {selectedItem.director && (
                              <div className="add-item-to-ranking-modal__metadata-item">
                                <span className="add-item-to-ranking-modal__metadata-label">
                                  Director
                                </span>
                                <span className="add-item-to-ranking-modal__metadata-value">
                                  {selectedItem.director}
                                </span>
                              </div>
                            )}
                            {selectedItem.creator && (
                              <div className="add-item-to-ranking-modal__metadata-item">
                                <span className="add-item-to-ranking-modal__metadata-label">
                                  Creator
                                </span>
                                <span className="add-item-to-ranking-modal__metadata-value">
                                  {selectedItem.creator}
                                </span>
                              </div>
                            )}
                            {selectedItem.productionCompany && (
                              <div className="add-item-to-ranking-modal__metadata-item">
                                <span className="add-item-to-ranking-modal__metadata-label">
                                  Production Company
                                </span>
                                <span className="add-item-to-ranking-modal__metadata-value">
                                  {selectedItem.productionCompany}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Ratings & Votes */}
                        <div className="add-item-to-ranking-modal__metadata-section">
                          <h5 className="add-item-to-ranking-modal__metadata-section-title">
                            Ratings & Votes
                          </h5>
                          <div className="add-item-to-ranking-modal__metadata-list">
                            <div className="add-item-to-ranking-modal__metadata-item">
                              <span className="add-item-to-ranking-modal__metadata-label">
                                TMDB Rating
                              </span>
                              <div className="add-item-to-ranking-modal__rating-display">
                                <i className="fas fa-star" />
                                <span className="add-item-to-ranking-modal__rating-value">
                                  {selectedItem.voteAverage?.toFixed(1) || "N/A"}
                                </span>
                                <span className="add-item-to-ranking-modal__metadata-value">
                                  ({selectedItem.voteCount} votes)
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Genres */}
                        {selectedItem.genres && selectedItem.genres.length > 0 && (
                          <div className="add-item-to-ranking-modal__metadata-section">
                            <h5 className="add-item-to-ranking-modal__metadata-section-title">
                              Genres
                            </h5>
                            <div className="add-item-to-ranking-modal__metadata-genres">
                              {selectedItem.genres.map((genre) => (
                                <span
                                  key={genre.id}
                                  className="add-item-to-ranking-modal__metadata-genre"
                                >
                                  {genre.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* External IDs */}
                        <div className="add-item-to-ranking-modal__metadata-section">
                          <h5 className="add-item-to-ranking-modal__metadata-section-title">
                            External IDs
                          </h5>
                          <div className="add-item-to-ranking-modal__external-ids">
                            {selectedItem.imdbId && (
                              <div className="add-item-to-ranking-modal__metadata-item">
                                <span className="add-item-to-ranking-modal__metadata-label">
                                  IMDb ID
                                </span>
                                <a
                                  href={`https://www.imdb.com/title/${selectedItem.imdbId}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="add-item-to-ranking-modal__metadata-link"
                                >
                                  {selectedItem.imdbId}
                                </a>
                              </div>
                            )}
                            <div className="add-item-to-ranking-modal__metadata-item">
                              <span className="add-item-to-ranking-modal__metadata-label">
                                TMDB ID
                              </span>
                              <a
                                href={TmdbService.getTmdbUrl(
                                  selectedItem.tmdbId,
                                  selectedItem.mediaType
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="add-item-to-ranking-modal__metadata-link"
                              >
                                {selectedItem.tmdbId}
                              </a>
                            </div>
                          </div>
                        </div>

                        {/* Budget & Revenue (Movies only) */}
                        {selectedItem.mediaType === "movie" &&
                          ((fullDetails as TmdbMovieDetailsResponse).budget > 0 ||
                            (fullDetails as TmdbMovieDetailsResponse).revenue > 0) && (
                            <div className="add-item-to-ranking-modal__metadata-section">
                              <h5 className="add-item-to-ranking-modal__metadata-section-title">
                                Financials
                              </h5>
                              <div className="add-item-to-ranking-modal__metadata-list">
                                {(fullDetails as TmdbMovieDetailsResponse).budget > 0 && (
                                  <div className="add-item-to-ranking-modal__metadata-item">
                                    <span className="add-item-to-ranking-modal__metadata-label">
                                      Budget
                                    </span>
                                    <span className="add-item-to-ranking-modal__metadata-value">
                                      {formatCurrency(
                                        (fullDetails as TmdbMovieDetailsResponse).budget
                                      )}
                                    </span>
                                  </div>
                                )}
                                {(fullDetails as TmdbMovieDetailsResponse).revenue > 0 && (
                                  <div className="add-item-to-ranking-modal__metadata-item">
                                    <span className="add-item-to-ranking-modal__metadata-label">
                                      Revenue
                                    </span>
                                    <span className="add-item-to-ranking-modal__metadata-value">
                                      {formatCurrency(
                                        (fullDetails as TmdbMovieDetailsResponse).revenue
                                      )}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                      </div>
                    </div>
                  )}

                  {/* Seasons (TV series only) */}
                  {selectedItem.mediaType === "tv" &&
                    (fullDetails as TmdbTvSeriesDetailsResponse).seasons &&
                    (fullDetails as TmdbTvSeriesDetailsResponse).seasons.length > 0 && (
                      <div className="add-item-to-ranking-modal__seasons">
                        <h4 className="add-item-to-ranking-modal__seasons-title">
                          Seasons
                        </h4>
                        <div className="add-item-to-ranking-modal__seasons-list">
                          {(fullDetails as TmdbTvSeriesDetailsResponse).seasons
                            .filter((season) => season.season_number !== 0) // Filter out "Specials" season
                            .map((season) => (
                              <label
                                key={season.id}
                                className="add-item-to-ranking-modal__season-option"
                              >
                                <input
                                  type="checkbox"
                                  checked={true} // Always checked for now
                                  readOnly
                                />
                                <span>
                                  Season {season.season_number} (
                                  {season.episode_count} episodes)
                                </span>
                              </label>
                            ))}
                        </div>
                      </div>
                    )}
                </>
              )}
            </>
          )}
        </div>

        <div className="add-item-to-ranking-modal__actions">
          <button
            type="button"
            className="add-item-to-ranking-modal__cancel button button--secondary"
            onClick={handleClose}
            disabled={isAdding}
          >
            Cancel
          </button>
          <button
            type="button"
            className="add-item-to-ranking-modal__add button button--primary"
            onClick={handleAddItem}
            disabled={isAdding || !selectedItem || isAlreadyInRanking}
          >
            {isAdding ? (
              <>
                <i className="fas fa-spinner fa-spin" />
                <span>Adding...</span>
              </>
            ) : (
              <>
                <i className="fas fa-plus" />
                <span>Add to Ranking</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

