import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ITEM_STATUS } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import { useToast, useUserRole } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { PlexService } from "../../services/plex";
import { RadarrService } from "../../services/radarr";
import { SonarrService } from "../../services/sonarr";
import { TmdbService } from "../../services/tmdb";
import type { Item, ItemStatus } from "../../state/item";
import type { List } from "../../state/list";
import {
  DOWNLOAD_STATUS_LABELS,
  getItemDownloadStatus,
} from "../../utils/downloadStatus";
import { ErrorHandler } from "../../utils/errorHandler";
import {
  getStatusFromMediaData,
  isQueuedOrDownloaded,
  pollForQueuedStatus,
} from "../../utils/pollForQueuedStatus";
import { AddToListModal } from "../add-to-list-modal";
import { ItemActions } from "../item-actions";
import "./poster.scss";

/**
 * Poster component props
 */
type PosterProps = {
  /** The item to display */
  item: Item;
  /** Click handler (overrides default navigation) */
  onClick?: () => void;
  /** Handler for status change */
  onStatusChange?: (itemId: string, newStatus: ItemStatus) => void;
  /** Handler for item deletion */
  onDelete?: (itemId: string) => void;
  /** Lists for adding item to list modal */
  lists?: List[];
  /** Whether lists are loading */
  listsLoading?: boolean;
  /** Handler for adding item to a list */
  onAddToList?: (listId: string, itemId: string) => Promise<void>;
  /** Handler for adding item to library (for items not in library) */
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv") => Promise<void>;
  /** Whether to show the admin lock action (defaults to true) */
  enableAdminLock?: boolean;
  /** Whether this item is already in the user's library (shows an indicator) */
  inLibrary?: boolean;
};

/**
 * Poster component
 * Displays a movie or TV series poster with metadata
 */
const PosterComponent = function Poster({
  item,
  onClick,
  onStatusChange,
  onDelete,
  lists,
  listsLoading,
  onAddToList,
  onAddToLibrary,
  enableAdminLock = true,
  inLibrary = false,
}: PosterProps) {
  const {
    radarrMovies,
    sonarrSeries,
    radarrQueue,
    sonarrQueue,
    plexLibraryItems,
    refreshRadarrSonarr,
    userData,
  } = useContext(DataContext);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isAddToListModalOpen, setIsAddToListModalOpen] = useState(false);
  const [isAddingToLibrary, setIsAddingToLibrary] = useState(false);
  const [isAdminLocked, setIsAdminLocked] = useState(false);
  const [isTogglingAdminLock, setIsTogglingAdminLock] = useState(false);
  const toast = useToast();
  const { admin } = useUserRole();

  /**
   * Formats runtime for display, or null when no runtime is available (so the
   * label can be omitted rather than showing a placeholder).
   */
  const formattedRuntime = useMemo((): string | null => {
    if (item.mediaType === "movie" && item.runtime) {
      const hours = Math.floor(item.runtime / 60);
      const minutes = item.runtime % 60;
      if (hours > 0) {
        return `${hours}h ${minutes}m`;
      }
      return `${minutes}m`;
    }
    if (
      item.mediaType === "tv" &&
      item.episodeRunTime &&
      item.episodeRunTime.length > 0
    ) {
      const avgRuntime = item.episodeRunTime[0];
      return `${avgRuntime}m`;
    }
    return null;
  }, [item.mediaType, item.runtime, item.episodeRunTime]);

  /**
   * Formats release date for display
   */
  const formattedYear = useMemo((): string => {
    if (!item.releaseDate) {
      return "N/A";
    }
    try {
      const date = new Date(item.releaseDate);
      return date.getFullYear().toString();
    } catch {
      return "N/A";
    }
  }, [item.releaseDate]);

  const posterUrl = useMemo(
    () => TmdbService.getImageUrl(item.posterPath),
    [item.posterPath],
  );
  const hasPoster = Boolean(item.posterPath);

  /**
   * Determines download status for the item
   */
  const downloadStatus = useMemo(
    () =>
      getItemDownloadStatus(
        item,
        radarrMovies,
        sonarrSeries,
        radarrQueue,
        sonarrQueue,
      ),
    [item, radarrMovies, sonarrSeries, radarrQueue, sonarrQueue],
  );

  const isInDownloader = downloadStatus !== null;

  /**
   * Finds matching Plex item by tmdbId first, then by title, then by radarr/sonarr title
   */
  const matchingPlexItem = useMemo(() => {
    // First try to match by tmdbId
    if (item.tmdbId) {
      const matchByTmdbId = plexLibraryItems.find(
        (plexItem) => plexItem.tmdbId === item.tmdbId,
      );
      if (matchByTmdbId) {
        return matchByTmdbId;
      }
    }

    // Fallback to title matching
    const normalizedTitle = item.title.toLowerCase().trim();
    const matchByTitle = plexLibraryItems.find((plexItem) => {
      const plexTitle = plexItem.title?.toLowerCase().trim();
      // For TV shows, also check grandparentTitle (series title)
      const plexSeriesTitle = plexItem.grandparentTitle?.toLowerCase().trim();
      return (
        plexTitle === normalizedTitle || plexSeriesTitle === normalizedTitle
      );
    });
    if (matchByTitle) {
      return matchByTitle;
    }

    // Third step: match by radarr/sonarr title
    if (item.tmdbId) {
      let downloaderTitle: string | undefined;

      if (item.mediaType === "movie") {
        const radarrMovie = radarrMovies.find(
          (movie) => movie.tmdbId === item.tmdbId,
        );
        downloaderTitle = radarrMovie?.title;
      } else if (item.mediaType === "tv") {
        const sonarrSeriesItem = sonarrSeries.find(
          (series) => series.tmdbId === item.tmdbId,
        );
        downloaderTitle = sonarrSeriesItem?.title;
      }

      if (downloaderTitle) {
        const normalizedDownloaderTitle = downloaderTitle.toLowerCase().trim();
        return plexLibraryItems.find((plexItem) => {
          const plexTitle = plexItem.title?.toLowerCase().trim();
          // For TV shows, also check grandparentTitle (series title)
          const plexSeriesTitle = plexItem.grandparentTitle
            ?.toLowerCase()
            .trim();
          return (
            plexTitle === normalizedDownloaderTitle ||
            plexSeriesTitle === normalizedDownloaderTitle
          );
        });
      }
    }

    return undefined;
  }, [
    item.tmdbId,
    item.title,
    item.mediaType,
    plexLibraryItems,
    radarrMovies,
    sonarrSeries,
  ]);

  const canPlay =
    downloadStatus === "downloaded" && matchingPlexItem !== undefined;

  /**
   * Handles click to navigate to TMDB page
   */
  const handleClick = useCallback(() => {
    if (onClick) {
      onClick();
    } else {
      const tmdbUrl = TmdbService.getTmdbUrl(item.tmdbId, item.mediaType);
      window.open(tmdbUrl, "_blank", "noopener,noreferrer");
    }
  }, [onClick, item.tmdbId, item.mediaType]);

  /**
   * Handles download button click
   */
  const handleDownloadClick = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isDownloading || isInDownloader) {
        return;
      }

      try {
        setIsDownloading(true);
        if (item.mediaType === "movie") {
          const movie = await RadarrService.getMovieById(item.tmdbId);
          await RadarrService.addMovie(movie);
        } else {
          const series = await SonarrService.getSeriesById(item.tmdbId);
          await SonarrService.addSeries(series);
        }

        // Create import request for this item
        if (userData) {
          try {
            await FirestoreService.createImportRequest(
              userData.id,
              item.tmdbId,
              item.mediaType,
            );
          } catch (error) {
            // Log error but don't fail the import if request creation fails
            ErrorHandler.handle(error, "Create Import Request");
          }
        }

        // Refresh Radarr/Sonarr data to update the UI
        const mediaData = await refreshRadarrSonarr();
        toast("Item added to download queue", "success");

        // Radarr/Sonarr grab releases asynchronously, so the item is usually
        // not in the queue yet. Poll a few times so the UI reflects the queued
        // status once the torrent is picked up.
        if (!isQueuedOrDownloaded(getStatusFromMediaData(item, mediaData))) {
          await pollForQueuedStatus(item, refreshRadarrSonarr);
        }
      } catch (error) {
        const errorMessage = ErrorHandler.getUserMessage(error);
        toast(`Failed to add item: ${errorMessage}`, "error");
      } finally {
        setIsDownloading(false);
      }
    },
    [isDownloading, isInDownloader, item, refreshRadarrSonarr, toast],
  );

  /**
   * Handles play button click
   */
  const handlePlayClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (matchingPlexItem) {
        PlexService.openForPlayback(matchingPlexItem);
      }
    },
    [matchingPlexItem],
  );

  /**
   * Handles delete button click
   */
  const handleDeleteClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onDelete) {
        onDelete(item.id);
      }
    },
    [onDelete, item.id],
  );

  /**
   * Handles add to list button click
   */
  const handleAddToListClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setIsAddToListModalOpen(true);
  }, []);

  /**
   * Handles add to library button click
   */
  const handleAddToLibraryClick = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!onAddToLibrary) {
        return;
      }
      try {
        setIsAddingToLibrary(true);
        await onAddToLibrary(item.tmdbId, item.mediaType);
        toast("Item added to library", "success");
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Failed to add item to library";
        toast(errorMessage, "error");
      } finally {
        setIsAddingToLibrary(false);
      }
    },
    [onAddToLibrary, item.tmdbId, item.mediaType, toast],
  );

  /**
   * Fetches admin lock status for the item
   */
  useEffect(() => {
    if (!admin || !enableAdminLock) {
      return;
    }

    const fetchAdminLockStatus = async () => {
      try {
        const lock = await FirestoreService.getDeleteLock(item.tmdbId);
        setIsAdminLocked(lock?.adminLocked ?? false);
      } catch (error) {
        ErrorHandler.handle(error, "Get Admin Lock Status");
        setIsAdminLocked(false);
      }
    };

    fetchAdminLockStatus();
  }, [admin, item.tmdbId, enableAdminLock]);

  /**
   * Handles admin lock toggle button click
   */
  const handleAdminLockToggle = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!admin) {
        return;
      }

      try {
        setIsTogglingAdminLock(true);
        const newLockStatus = !isAdminLocked;
        await FirestoreService.updateDeleteLockAdminStatus(
          item.tmdbId,
          newLockStatus,
        );
        setIsAdminLocked(newLockStatus);
        toast(
          newLockStatus ? "Item admin locked" : "Item admin unlocked",
          "success",
        );
      } catch (error) {
        const errorMessage = ErrorHandler.getUserMessage(error);
        toast(`Failed to update admin lock: ${errorMessage}`, "error");
      } finally {
        setIsTogglingAdminLock(false);
      }
    },
    [admin, item.tmdbId, isAdminLocked, toast],
  );

  return (
    <div
      className={`poster ${
        item.status === ITEM_STATUS.WATCHED ? "poster--watched" : ""
      } ${admin ? "poster--admin" : ""}`}
      onClick={handleClick}
      role="button"
      tabIndex={0}
    >
      <div className="poster__image-container">
        {hasPoster ? (
          <img
            src={posterUrl}
            alt={item.title}
            className="poster__image"
            loading="lazy"
          />
        ) : (
          <div className="poster__placeholder">
            <span className="poster__placeholder-text">No Poster</span>
          </div>
        )}
        {downloadStatus && (
          <div
            className={`poster__download-indicator poster__download-indicator--${downloadStatus}`}
            aria-label={DOWNLOAD_STATUS_LABELS[downloadStatus]}
          >
            <i className="fas fa-download" />
            <span className="poster__download-indicator-tooltip" role="tooltip">
              {DOWNLOAD_STATUS_LABELS[downloadStatus]}
            </span>
          </div>
        )}
        {!isInDownloader && (
          <button
            type="button"
            className="poster__download"
            onClick={handleDownloadClick}
            disabled={isDownloading}
            aria-label="Add to download"
            title="Add to download"
          >
            <i
              className={`fas ${
                isDownloading ? "fa-spinner fa-spin" : "fa-download"
              }`}
            />
          </button>
        )}
        {canPlay && (
          <button
            type="button"
            className="poster__play"
            onClick={handlePlayClick}
            aria-label="Play in Plex"
            title="Play in Plex"
          >
            <i className="fas fa-play" />
          </button>
        )}
        {onAddToList && lists && (
          <button
            type="button"
            className="poster__add-to-list"
            onClick={handleAddToListClick}
            aria-label="Add to list"
            title="Add to list"
          >
            <i className="fas fa-list" />
          </button>
        )}
        {admin && enableAdminLock && (
          <button
            type="button"
            className={`poster__admin-lock ${
              isAdminLocked ? "poster__admin-lock--locked" : ""
            }`}
            onClick={handleAdminLockToggle}
            disabled={isTogglingAdminLock}
            aria-label={
              isAdminLocked ? "Unlock item (admin)" : "Lock item (admin)"
            }
            title={isAdminLocked ? "Unlock item (admin)" : "Lock item (admin)"}
          >
            <i
              className={`fas ${
                isTogglingAdminLock
                  ? "fa-spinner fa-spin"
                  : isAdminLocked
                    ? "fa-lock"
                    : "fa-unlock"
              }`}
            />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            className="poster__delete"
            onClick={handleDeleteClick}
            aria-label="Delete item"
            title="Delete item"
          >
            <i className="fas fa-trash" />
          </button>
        )}
        <div className="poster__rating-container">
          {item.mediaType === "tv" && item.seasonNumber !== undefined && (
            <span className="poster__season-badge">S{item.seasonNumber}</span>
          )}
          {item.voteAverage != null && item.voteAverage > 0 && (
            <div className="poster__rating">
              <span className="poster__rating-value">
                {item.voteAverage.toFixed(1)}
              </span>
              <i className="fas fa-star" />
            </div>
          )}
        </div>
      </div>
      <div className="poster__info">
        <h3 className="poster__title" title={item.title}>
          {item.title}
        </h3>
        <div className="poster__metadata">
          <span className="poster__type">
            {item.mediaType === "movie" ? "Movie" : "TV Series"}
          </span>
          <span className="poster__separator">•</span>
          <span className="poster__year">{formattedYear}</span>
          {item.mediaType === "movie" && formattedRuntime !== null && (
            <>
              <span className="poster__separator">•</span>
              <span className="poster__runtime">{formattedRuntime}</span>
            </>
          )}
        </div>
        {item.genres && item.genres.length > 0 && (
          <div className="poster__genres">
            {item.genres.slice(0, 2).map((genre) => (
              <span key={genre.id} className="poster__genre">
                {genre.name}
              </span>
            ))}
          </div>
        )}
        {onStatusChange && (
          <ItemActions item={item} onStatusChange={onStatusChange} />
        )}
        {inLibrary && !onStatusChange && (
          <div className="item-actions">
            <div className="poster__in-library" aria-label="In Library">
              <i className="fas fa-check" aria-hidden="true" />
              <span>In Library</span>
            </div>
          </div>
        )}
        {onAddToLibrary && !onStatusChange && !inLibrary && (
          <div className="item-actions" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="item-actions__button btn-secondary"
              onClick={handleAddToLibraryClick}
              disabled={isAddingToLibrary}
              aria-label="Add to library"
            >
              {isAddingToLibrary ? (
                <>
                  <i className="fas fa-spinner fa-spin" aria-hidden="true" />
                  <span>Adding...</span>
                </>
              ) : (
                <>
                  <i className="fas fa-plus" aria-hidden="true" />
                  <span>Add to Library</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {onAddToList && lists && (
        <AddToListModal
          isOpen={isAddToListModalOpen}
          onClose={() => setIsAddToListModalOpen(false)}
          item={item}
          lists={lists}
          loading={listsLoading}
          onAddToList={onAddToList}
        />
      )}
    </div>
  );
};

/**
 * Memoized Poster component to prevent unnecessary re-renders
 */
export const Poster = React.memo(PosterComponent);
