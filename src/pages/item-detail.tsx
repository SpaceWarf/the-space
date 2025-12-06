import { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Spinner } from "../components/spinner/spinner";
import { DeleteConfirmModal } from "../features/library/components/DeleteConfirmModal";
import { useLibraryItems } from "../features/library";
import { DataContext } from "../contexts/DataContext";
import { FirestoreService } from "../services/firestore";
import { PlexService } from "../services/plex";
import { RadarrService } from "../services/radarr";
import { SonarrService } from "../services/sonarr";
import { TmdbService } from "../services/tmdb";
import { formatLanguage } from "../utils/language";
import type { Item, ItemStatus } from "../state/item";
import type {
  TmdbMovieDetailsResponse,
  TmdbTvSeriesDetailsResponse,
} from "../state/tmdb";
import "./item-detail.scss";
import { PageWrapper } from "./page-wrapper";

/**
 * Item detail page component
 * Displays detailed information about a library item
 */
export function ItemDetail() {
  const { tmdbId } = useParams<{ tmdbId: string }>();
  const navigate = useNavigate();
  const { items, loading, refreshItems } = useLibraryItems();
  const { radarrMovies, sonarrSeries, plexLibraryItems, refreshRadarrSonarr } = useContext(DataContext);
  const [item, setItem] = useState<Item | null>(null);
  const [fullDetails, setFullDetails] = useState<
    TmdbMovieDetailsResponse | TmdbTvSeriesDetailsResponse | null
  >(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  /**
   * Finds the item in the library by TMDB ID
   */
  useEffect(() => {
    if (!tmdbId || !items.length) {
      return;
    }

    const foundItem = items.find(
      (i) => i.tmdbId.toString() === tmdbId
    );
    setItem(foundItem || null);
  }, [tmdbId, items]);

  /**
   * Fetches full details from TMDB
   */
  useEffect(() => {
    if (!item) {
      return;
    }

    const fetchDetails = async () => {
      setIsLoadingDetails(true);
      try {
        if (item.mediaType === "movie") {
          const details = await TmdbService.getMovieDetails(item.tmdbId);
          setFullDetails(details);
        } else {
          const details = await TmdbService.getTvDetails(item.tmdbId);
          setFullDetails(details);
        }
      } catch (error) {
        console.error("Failed to fetch item details:", error);
      } finally {
        setIsLoadingDetails(false);
      }
    };

    fetchDetails();
  }, [item]);

  /**
   * Handles status change
   */
  const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
    try {
      await FirestoreService.updateItem(itemId, { status: newStatus });
      await refreshItems();
    } catch (error) {
      console.error("Failed to update item status:", error);
    }
  };

  /**
   * Determines download status for the item
   */
  const getDownloadStatus = (): "fetching" | "downloaded" | null => {
    if (!item) {
      return null;
    }
    if (item.mediaType === "movie") {
      const radarrMovie = radarrMovies.find((movie) => movie.tmdbId === item.tmdbId);
      if (radarrMovie) {
        if (radarrMovie.statistics.movieFileCount > 0) {
          return "downloaded";
        }
        return "fetching";
      }
    } else if (item.mediaType === "tv") {
      const sonarrSeriesItem = sonarrSeries.find((series) => series.tmdbId === item.tmdbId);
      if (sonarrSeriesItem) {
        if (sonarrSeriesItem.statistics.episodeFileCount > 0) {
          return "downloaded";
        }
        return "fetching";
      }
    }
    return null;
  };

  /**
   * Finds matching Plex item by tmdbId first, then by title
   */
  const findMatchingPlexItem = () => {
    if (!item) {
      return undefined;
    }
    // First try to match by tmdbId
    if (item.tmdbId) {
      const matchByTmdbId = plexLibraryItems.find(
        (plexItem) => plexItem.tmdbId === item.tmdbId
      );
      if (matchByTmdbId) {
        return matchByTmdbId;
      }
    }

    // Fallback to title matching
    const normalizedTitle = item.title.toLowerCase().trim();
    return plexLibraryItems.find((plexItem) => {
      const plexTitle = plexItem.title?.toLowerCase().trim();
      // For TV shows, also check grandparentTitle (series title)
      const plexSeriesTitle = plexItem.grandparentTitle?.toLowerCase().trim();
      return (
        plexTitle === normalizedTitle ||
        plexSeriesTitle === normalizedTitle
      );
    });
  };

  const downloadStatus = getDownloadStatus();
  const matchingPlexItem = findMatchingPlexItem();
  const canPlay = downloadStatus === "downloaded" && matchingPlexItem !== undefined;
  const isInDownloader = downloadStatus !== null;

  /**
   * Handles download button click
   */
  const handleDownloadClick = async () => {
    if (!item || isDownloading || isInDownloader) {
      return;
    }

    try {
      setIsDownloading(true);
      if (item.mediaType === "movie") {
        await RadarrService.addMovie({
          title: item.title,
          tmdbId: item.tmdbId,
        });
      } else {
        await SonarrService.addSeries({
          title: item.title,
          tmdbId: item.tmdbId,
        });
      }
      // Refresh Radarr/Sonarr data to update the UI
      await refreshRadarrSonarr();
    } catch (error) {
      console.error("Failed to add item for download:", error);
      // TODO: Show error message to user
    } finally {
      setIsDownloading(false);
    }
  };

  /**
   * Handles play button click
   */
  const handlePlayClick = () => {
    if (matchingPlexItem) {
      PlexService.openForPlayback(matchingPlexItem);
    }
  };

  /**
   * Handles delete button click
   */
  const handleDeleteClick = () => {
    if (item) {
      setDeleteItemId(item.id);
    }
  };

  /**
   * Gets the Radarr/Sonarr ID for the item
   */
  const getDownloaderId = (): number | null => {
    if (!item) {
      return null;
    }
    if (item.mediaType === "movie") {
      const radarrMovie = radarrMovies.find((movie) => movie.tmdbId === item.tmdbId);
      return radarrMovie?.id ?? null;
    } else {
      const sonarrSeriesItem = sonarrSeries.find((series) => series.tmdbId === item.tmdbId);
      return sonarrSeriesItem?.id ?? null;
    }
  };

  /**
   * Handles deleting files only
   */
  const handleDeleteFiles = async () => {
    if (!item || !deleteItemId) {
      return;
    }

    const downloaderId = getDownloaderId();
    if (!downloaderId) {
      return;
    }

    try {
      setIsDeleting(true);
      if (item.mediaType === "movie") {
        await RadarrService.deleteMovie(downloaderId, true);
      } else {
        await SonarrService.deleteSeries(downloaderId, true);
      }
      await refreshRadarrSonarr();
      setDeleteItemId(null);
    } catch (error) {
      console.error("Failed to delete files:", error);
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles deleting from library only
   */
  const handleDeleteFromLibrary = async () => {
    if (!deleteItemId) {
      return;
    }

    try {
      setIsDeleting(true);
      await FirestoreService.deleteItem(deleteItemId);
      navigate("/library");
    } catch (error) {
      console.error("Failed to delete item:", error);
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles deleting both files and library item
   */
  const handleDeleteBoth = async () => {
    if (!item || !deleteItemId) {
      return;
    }

    const downloaderId = getDownloaderId();

    try {
      setIsDeleting(true);
      // Delete files first if they exist
      if (downloaderId) {
        if (item.mediaType === "movie") {
          await RadarrService.deleteMovie(downloaderId, true);
        } else {
          await SonarrService.deleteSeries(downloaderId, true);
        }
        await refreshRadarrSonarr();
      }
      // Then delete from library
      await FirestoreService.deleteItem(deleteItemId);
      navigate("/library");
    } catch (error) {
      console.error("Failed to delete item and files:", error);
      throw error;
    } finally {
      setIsDeleting(false);
    }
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
      return "N/A";
    }
  };

  /**
   * Formats runtime for display
   */
  const formatRuntime = (runtime: number): string => {
    const hours = Math.floor(runtime / 60);
    const minutes = runtime % 60;
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  /**
   * Formats currency for display
   */
  const formatCurrency = (amount: number): string => {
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

  if (loading) {
    return (
      <PageWrapper>
        <div className="item-detail-loading">
          <Spinner size="large" text="Loading..." centered />
        </div>
      </PageWrapper>
    );
  }

  if (!item) {
    return (
      <PageWrapper>
        <div className="item-detail">
          <div className="item-detail__not-found">
            <h2>Item Not Found</h2>
            <p>This item is not in your library.</p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigate("/library")}
            >
              Back to Library
            </button>
          </div>
        </div>
      </PageWrapper>
    );
  }

  const posterUrl = TmdbService.getImageUrl(item.posterPath);
  const backdropUrl = TmdbService.getImageUrl(item.backdropPath, "original");

  return (
    <PageWrapper>
      <div className="item-detail">
        {/* Backdrop */}
        {backdropUrl && (
          <div className="item-detail__backdrop">
            <img src={backdropUrl} alt={item.title} />
            <div className="item-detail__backdrop-overlay" />
          </div>
        )}

        <div className="item-detail__container">
          {/* Header */}
          <div className="item-detail__header">
            <button
              type="button"
              className="item-detail__back"
              onClick={() => navigate("/library")}
            >
              <i className="fas fa-arrow-left" />
              <span>Back</span>
            </button>
          </div>

          {/* Main Content */}
          <div className="item-detail__content">
            {/* Poster and Basic Info */}
            <div className="item-detail__main">
              <div className="item-detail__poster">
                {posterUrl ? (
                  <a
                    href={TmdbService.getTmdbUrl(item.tmdbId, item.mediaType)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="item-detail__poster-link"
                  >
                    <img src={posterUrl} alt={item.title} />
                    <div className="item-detail__poster-icon">
                      <i className="fas fa-external-link-alt" />
                    </div>
                  </a>
                ) : (
                  <div className="item-detail__poster-placeholder">
                    <i className="fas fa-image" />
                    <span>No Poster</span>
                  </div>
                )}
              </div>

              <div className="item-detail__info">
                <h1 className="item-detail__title">{item.title}</h1>
                {item.director && (
                  <p className="item-detail__director">Directed by {item.director}</p>
                )}
                <div className="item-detail__meta">
                  <span className="item-detail__type">
                    {item.mediaType === "movie" ? "Movie" : "TV Series"}
                  </span>
                  {item.releaseDate && (
                    <>
                      <span className="item-detail__separator">•</span>
                      <span className="item-detail__year">
                        {new Date(item.releaseDate).getFullYear()}
                      </span>
                    </>
                  )}
                  {item.runtime && item.mediaType === "movie" && (
                    <>
                      <span className="item-detail__separator">•</span>
                      <span className="item-detail__runtime">
                        {formatRuntime(item.runtime)}
                      </span>
                    </>
                  )}
                  {item.episodeRunTime &&
                    item.episodeRunTime.length > 0 &&
                    item.mediaType === "tv" && (
                      <>
                        <span className="item-detail__separator">•</span>
                        <span className="item-detail__runtime">
                          {formatRuntime(item.episodeRunTime[0])} per episode
                        </span>
                      </>
                    )}
                </div>

                {item.voteAverage && item.voteAverage > 0 && (
                  <div className="item-detail__rating">
                    <span className="item-detail__rating-value">
                      {item.voteAverage.toFixed(1)}
                    </span>
                    <i className="fas fa-star" />
                  </div>
                )}

                {item.overview && (
                  <p className="item-detail__overview">{item.overview}</p>
                )}

                {/* Actions */}
                <div className="item-detail__actions">
                  {!isInDownloader && (
                    <button
                      type="button"
                      className="item-detail__action-btn item-detail__action-btn--download"
                      onClick={handleDownloadClick}
                      disabled={isDownloading}
                    >
                      <i className={`fas ${isDownloading ? "fa-spinner fa-spin" : "fa-download"}`} />
                      <span>{isDownloading ? "Adding..." : "Download"}</span>
                    </button>
                  )}
                  {canPlay && (
                    <button
                      type="button"
                      className="item-detail__action-btn item-detail__action-btn--play"
                      onClick={handlePlayClick}
                    >
                      <i className="fas fa-play" />
                      <span>Play</span>
                    </button>
                  )}
                  {(() => {
                    const getAvailableStatuses = (): ItemStatus[] => {
                      if (item.mediaType === "movie") {
                        if (item.status === "to_watch") {
                          return ["watched"];
                        } else if (item.status === "watched") {
                          return ["to_watch"];
                        }
                        return [];
                      } else {
                        if (item.status === "to_watch") {
                          return ["watching"];
                        } else if (item.status === "watching") {
                          return ["watched", "to_watch"];
                        } else if (item.status === "watched") {
                          return ["to_watch"];
                        }
                        return [];
                      }
                    };

                    const getStatusConfig = (
                      targetStatus: ItemStatus,
                      currentStatus: ItemStatus
                    ): { label: string; icon: string } => {
                      switch (targetStatus) {
                        case "to_watch":
                          if (currentStatus === "watching") {
                            return { label: "Stop Watching", icon: "fa-pause" };
                          }
                          return { label: "Mark as To Watch", icon: "fa-redo" };
                        case "watching":
                          return { label: "Start Watching", icon: "fa-play" };
                        case "watched":
                          return { label: "Mark as Watched", icon: "fa-check" };
                      }
                    };

                    const availableStatuses = getAvailableStatuses();

                    return (
                      <>
                        {availableStatuses.map((status) => {
                          const { label, icon } = getStatusConfig(status, item.status);
                          return (
                            <button
                              key={status}
                              type="button"
                              className="item-detail__action-btn item-detail__action-btn--icon"
                              onClick={() => handleStatusChange(item.id, status)}
                              data-tooltip={label}
                              aria-label={label}
                            >
                              <i className={`fas ${icon}`} />
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          className="item-detail__action-btn item-detail__action-btn--icon item-detail__action-btn--delete"
                          onClick={handleDeleteClick}
                          data-tooltip="Delete"
                          aria-label="Delete"
                        >
                          <i className="fas fa-trash" />
                        </button>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Full Details */}
            {isLoadingDetails ? (
              <div className="item-detail__loading">
                <Spinner size="medium" text="Loading details..." />
              </div>
            ) : (
              fullDetails && (
                <div className="item-detail__details">
                  <h2 className="item-detail__details-title">Details</h2>
                  <div className="item-detail__details-grid">
                    {/* Basic Information */}
                    <div className="item-detail__details-section">
                      <h3 className="item-detail__details-section-title">
                        Basic Information
                      </h3>
                      <div className="item-detail__details-item">
                        <span className="item-detail__details-label">
                          Release Date:
                        </span>
                        <span className="item-detail__details-value">
                          {formatDate(item.releaseDate)}
                        </span>
                      </div>
                      {item.mediaType === "tv" &&
                        fullDetails &&
                        "first_air_date" in fullDetails && (
                          <div className="item-detail__details-item">
                            <span className="item-detail__details-label">
                              First Air Date:
                            </span>
                            <span className="item-detail__details-value">
                              {formatDate(fullDetails.first_air_date)}
                            </span>
                          </div>
                        )}
                      {item.mediaType === "tv" &&
                        fullDetails &&
                        "last_air_date" in fullDetails &&
                        fullDetails.last_air_date && (
                          <div className="item-detail__details-item">
                            <span className="item-detail__details-label">
                              Last Air Date:
                            </span>
                            <span className="item-detail__details-value">
                              {formatDate(fullDetails.last_air_date)}
                            </span>
                          </div>
                        )}
                      <div className="item-detail__details-item">
                        <span className="item-detail__details-label">
                          Original Language:
                        </span>
                        <span className="item-detail__details-value">
                          {formatLanguage(item.originalLanguage)}
                        </span>
                      </div>
                      {fullDetails &&
                        (("original_title" in fullDetails &&
                          fullDetails.original_title) ||
                          ("original_name" in fullDetails &&
                            fullDetails.original_name)) && (
                          <div className="item-detail__details-item">
                            <span className="item-detail__details-label">
                              Original Title:
                            </span>
                            <span className="item-detail__details-value">
                              {"original_title" in fullDetails
                                ? fullDetails.original_title
                                : fullDetails.original_name}
                            </span>
                          </div>
                        )}
                      {item.director && (
                        <div className="item-detail__details-item">
                          <span className="item-detail__details-label">
                            Director:
                          </span>
                          <span className="item-detail__details-value">
                            {item.director}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Ratings & Popularity */}
                    <div className="item-detail__details-section">
                      <h3 className="item-detail__details-section-title">
                        Ratings & Popularity
                      </h3>
                      <div className="item-detail__details-item">
                        <span className="item-detail__details-label">
                          Average Rating:
                        </span>
                        <div className="item-detail__rating-display">
                          {item.voteAverage ? (
                            <>
                              <span className="item-detail__rating-value">
                                {item.voteAverage.toFixed(1)}
                              </span>
                              <i className="fas fa-star" />
                            </>
                          ) : (
                            <span className="item-detail__details-value">N/A</span>
                          )}
                        </div>
                      </div>
                      {fullDetails && "vote_count" in fullDetails && (
                        <div className="item-detail__details-item">
                          <span className="item-detail__details-label">
                            Vote Count:
                          </span>
                          <span className="item-detail__details-value">
                            {fullDetails.vote_count.toLocaleString()}
                          </span>
                        </div>
                      )}
                      {fullDetails && "popularity" in fullDetails && (
                        <div className="item-detail__details-item">
                          <span className="item-detail__details-label">
                            Popularity:
                          </span>
                          <span className="item-detail__details-value">
                            {fullDetails.popularity.toFixed(2)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Duration */}
                    <div className="item-detail__details-section">
                      <h3 className="item-detail__details-section-title">
                        Duration
                      </h3>
                      {item.mediaType === "movie" && (
                        <div className="item-detail__details-item">
                          <span className="item-detail__details-label">
                            Runtime:
                          </span>
                          <span className="item-detail__details-value">
                            {formatRuntime(item.runtime || 0)}
                          </span>
                        </div>
                      )}
                      {item.mediaType === "tv" && (
                        <>
                          <div className="item-detail__details-item">
                            <span className="item-detail__details-label">
                              Number of Seasons:
                            </span>
                            <span className="item-detail__details-value">
                              {item.numberOfSeasons || "N/A"}
                            </span>
                          </div>
                          <div className="item-detail__details-item">
                            <span className="item-detail__details-label">
                              Number of Episodes:
                            </span>
                            <span className="item-detail__details-value">
                              {item.numberOfEpisodes || "N/A"}
                            </span>
                          </div>
                          {item.episodeRunTime &&
                            item.episodeRunTime.length > 0 && (
                              <div className="item-detail__details-item">
                                <span className="item-detail__details-label">
                                  Episode Runtime:
                                </span>
                                <span className="item-detail__details-value">
                                  {item.episodeRunTime
                                    .map((rt) => formatRuntime(rt))
                                    .join(", ")}
                                </span>
                              </div>
                            )}
                          {fullDetails && "in_production" in fullDetails && (
                            <div className="item-detail__details-item">
                              <span className="item-detail__details-label">
                                In Production:
                              </span>
                              <span className="item-detail__details-value">
                                {fullDetails.in_production ? "Yes" : "No"}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Genres */}
                    {item.genres && item.genres.length > 0 && (
                      <div className="item-detail__details-section">
                        <h3 className="item-detail__details-section-title">
                          Genres
                        </h3>
                        <div className="item-detail__genres">
                          {item.genres.map((genre) => (
                            <span key={genre.id} className="item-detail__genre">
                              {genre.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Production Company */}
                    {fullDetails &&
                      "production_companies" in fullDetails &&
                      fullDetails.production_companies &&
                      fullDetails.production_companies.length > 0 && (
                        <div className="item-detail__details-section">
                          <h3 className="item-detail__details-section-title">
                            Production Company
                          </h3>
                          <div className="item-detail__details-item">
                            <span className="item-detail__details-value">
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
                        <div className="item-detail__details-section">
                          <h3 className="item-detail__details-section-title">
                            Production Countries
                          </h3>
                          <div className="item-detail__metadata-list">
                            {fullDetails.production_countries.map(
                              (country: { iso_3166_1: string; name: string }) => (
                                <span
                                  key={country.iso_3166_1}
                                  className="item-detail__metadata-list-item"
                                >
                                  {country.name}
                                </span>
                              )
                            )}
                          </div>
                        </div>
                      )}

                    {/* Financials (Movies only) */}
                    {item.mediaType === "movie" &&
                      fullDetails &&
                      "budget" in fullDetails &&
                      "revenue" in fullDetails && (
                        <div className="item-detail__details-section">
                          <h3 className="item-detail__details-section-title">
                            Financials
                          </h3>
                          {fullDetails.budget > 0 && (
                            <div className="item-detail__details-item">
                              <span className="item-detail__details-label">
                                Budget:
                              </span>
                              <span className="item-detail__details-value">
                                {formatCurrency(fullDetails.budget)}
                              </span>
                            </div>
                          )}
                          {fullDetails.revenue > 0 && (
                            <div className="item-detail__details-item">
                              <span className="item-detail__details-label">
                                Revenue:
                              </span>
                              <span className="item-detail__details-value">
                                {formatCurrency(fullDetails.revenue)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                    {/* External IDs */}
                    <div className="item-detail__details-section">
                      <h3 className="item-detail__details-section-title">
                        External IDs
                      </h3>
                      <div className="item-detail__external-ids">
                        <div className="item-detail__details-item">
                          <span className="item-detail__details-label">
                            TMDB ID:
                          </span>
                          <a
                            href={TmdbService.getTmdbUrl(item.tmdbId, item.mediaType)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="item-detail__details-link"
                          >
                            {item.tmdbId}
                          </a>
                        </div>
                        {item.mediaType === "movie" && item.imdbId && (
                          <div className="item-detail__details-item">
                            <span className="item-detail__details-label">
                              IMDb ID:
                            </span>
                            <a
                              href={`https://www.imdb.com/title/${item.imdbId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="item-detail__details-link"
                            >
                              {item.imdbId}
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Homepage */}
                    {item.homepage && (
                      <div className="item-detail__details-section">
                        <h3 className="item-detail__details-section-title">
                          Links
                        </h3>
                        <div className="item-detail__details-item">
                          <a
                            href={item.homepage}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="item-detail__details-link"
                          >
                            Official Homepage
                          </a>
                        </div>
                      </div>
                    )}

                    {/* TV-specific fields */}
                    {item.mediaType === "tv" &&
                      fullDetails &&
                      "created_by" in fullDetails &&
                      fullDetails.created_by &&
                      fullDetails.created_by.length > 0 && (
                        <div className="item-detail__details-section">
                          <h3 className="item-detail__details-section-title">
                            Created By
                          </h3>
                          <div className="item-detail__metadata-list">
                            {fullDetails.created_by.map(
                              (creator: { id: number; name: string }) => (
                                <span
                                  key={creator.id}
                                  className="item-detail__metadata-list-item"
                                >
                                  {creator.name}
                                </span>
                              )
                            )}
                          </div>
                        </div>
                      )}

                    {item.mediaType === "tv" &&
                      fullDetails &&
                      "networks" in fullDetails &&
                      fullDetails.networks &&
                      fullDetails.networks.length > 0 && (
                        <div className="item-detail__details-section">
                          <h3 className="item-detail__details-section-title">
                            Networks
                          </h3>
                          <div className="item-detail__metadata-list">
                            {fullDetails.networks.map(
                              (network: { id: number; name: string }) => (
                                <span
                                  key={network.id}
                                  className="item-detail__metadata-list-item"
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
              )
            )}
          </div>
        </div>

        {/* Delete Confirmation Modal */}
        <DeleteConfirmModal
          isOpen={deleteItemId !== null}
          itemTitle={item.title}
          hasDownloadedFiles={isInDownloader}
          onClose={() => setDeleteItemId(null)}
          onDeleteFiles={handleDeleteFiles}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onDeleteBoth={handleDeleteBoth}
          isDeleting={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}

