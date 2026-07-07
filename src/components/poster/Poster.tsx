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
import { MediaTile } from "../media-tile";
import { TileMenu, type TileMenuItem } from "../tile-menu";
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
  const [isRefreshingMetadata, setIsRefreshingMetadata] = useState(false);
  const toast = useToast();
  const { admin } = useUserRole();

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
   * Handles refreshing the item's metadata from the TMDB API. Re-fetches the
   * enriched TMDB data and updates the stored item, preserving the user's watch
   * status (the enriched payload's `status` is the TMDB release status, not the
   * watch status). The realtime item listener propagates the update to the UI.
   */
  const handleRefreshMetadata = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isRefreshingMetadata) {
        return;
      }
      try {
        setIsRefreshingMetadata(true);
        const enriched = await TmdbService.enrichItemFromId(
          item.tmdbId,
          item.mediaType,
        );
        const metadata: Partial<Item> = {
          ...enriched,
          status: item.status,
        };
        await FirestoreService.updateItem(item.id, metadata);
        toast("Item data refreshed from TMDB", "success");
      } catch (error) {
        const errorMessage = ErrorHandler.getUserMessage(error);
        toast(`Failed to refresh item: ${errorMessage}`, "error");
      } finally {
        setIsRefreshingMetadata(false);
      }
    },
    [
      isRefreshingMetadata,
      item.id,
      item.tmdbId,
      item.mediaType,
      item.status,
      toast,
    ],
  );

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

  /**
   * Secondary tile actions collected into the persistent overlay menu so they
   * are reachable without hover (touch-friendly).
   */
  const overlayMenuItems: TileMenuItem[] = [];
  if (onAddToList && lists) {
    overlayMenuItems.push({
      id: "add-to-list",
      icon: "fas fa-list",
      label: "Add to list",
      onClick: handleAddToListClick,
    });
  }
  // Refresh from TMDB is only offered for genuine library items (those whose
  // watch status can be changed), not metadata-only or discover results.
  if (onStatusChange) {
    overlayMenuItems.push({
      id: "refresh-metadata",
      icon: isRefreshingMetadata
        ? "fas fa-spinner fa-spin"
        : "fas fa-arrows-rotate",
      label: "Refresh Metadata",
      onClick: handleRefreshMetadata,
      disabled: isRefreshingMetadata,
    });
  }
  if (admin && enableAdminLock) {
    overlayMenuItems.push({
      id: "admin-lock",
      icon: isTogglingAdminLock
        ? "fas fa-spinner fa-spin"
        : isAdminLocked
          ? "fas fa-lock"
          : "fas fa-unlock",
      label: isAdminLocked ? "Unlock (admin)" : "Lock (admin)",
      onClick: handleAdminLockToggle,
      disabled: isTogglingAdminLock,
    });
  }
  if (onDelete) {
    overlayMenuItems.push({
      id: "delete",
      icon: "fas fa-trash",
      label: "Delete",
      danger: true,
      onClick: handleDeleteClick,
    });
  }

  const posterOverlay = (
    <>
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
      <TileMenu items={overlayMenuItems} ariaLabel="Item actions" />
    </>
  );

  const footer = (
    <>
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
    </>
  );

  return (
    <>
      <MediaTile
        item={item}
        onClick={handleClick}
        className={admin ? "media-tile--admin" : ""}
        dimmed={item.status === ITEM_STATUS.WATCHED}
        showRuntime
        posterOverlay={posterOverlay}
        footer={footer}
      />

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
    </>
  );
};

/**
 * Memoized Poster component to prevent unnecessary re-renders
 */
export const Poster = React.memo(PosterComponent);
