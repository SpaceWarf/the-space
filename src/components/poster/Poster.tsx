import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ITEM_STATUS } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import { useToast, useUserRole } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { getSeerrPlaybackId } from "../../utils/seerrPlayback";
import { JellyfinService } from "../../services/jellyfin";
import { SeerrService } from "../../services/seerr";
import { TmdbService } from "../../services/tmdb";
import type { Item, ItemStatus } from "../../state/item";
import type { List } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import {
  DOWNLOAD_STATUS_LABELS,
  getItemDownloadStatus,
  getMediaRequestState,
} from "../../utils/downloadStatus";
import { ErrorHandler } from "../../utils/errorHandler";
import {
  getStatusFromMediaData,
  isQueuedOrDownloaded,
  pollForQueuedStatus,
} from "../../utils/pollForQueuedStatus";
import { AddToListModal } from "../add-to-list-modal";
import { AddToRankingModal } from "../add-to-ranking-modal";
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
  /** Handler for removing an item from a list (enables de-selecting current lists) */
  onRemoveFromList?: (listId: string, itemId: string) => Promise<void>;
  /** Rankings for adding item to ranking modal */
  rankings?: Ranking[];
  /** Whether rankings are loading */
  rankingsLoading?: boolean;
  /** Handler for adding item to a ranking */
  onAddToRanking?: (rankingId: string, itemId: string) => Promise<void>;
  /** Handler for removing an item from a ranking (enables de-selecting current rankings) */
  onRemoveFromRanking?: (rankingId: string, itemId: string) => Promise<void>;
  /** Handler for adding item to library (for items not in library) */
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv") => Promise<void>;
  /** Whether to show the admin lock action (defaults to true) */
  enableAdminLock?: boolean;
  /** Whether this item is already in the user's library (hides the "Add to Library" button) */
  inLibrary?: boolean;
  /** Optional recommendation badge info (Letterboxd) */
  recommendationBadge?: { count: number; seeds: string[] };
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
  onRemoveFromList,
  rankings,
  rankingsLoading,
  onAddToRanking,
  onRemoveFromRanking,
  onAddToLibrary,
  enableAdminLock = true,
  inLibrary = false,
  recommendationBadge,
}: PosterProps) {
  const {
    seerrMedia,
    seerrError,
    refreshMedia,
    sonarrSeasons,
    sonarrError,
    sonarrLoaded,
  } = useContext(DataContext);
  const [isDownloading, setIsDownloading] = useState(false);
  const requestInFlightRef = useRef<boolean>(false);
  const [isAddToListModalOpen, setIsAddToListModalOpen] = useState(false);
  const [isAddToRankingModalOpen, setIsAddToRankingModalOpen] = useState(false);
  const [isAddingToLibrary, setIsAddingToLibrary] = useState(false);
  const [isAdminLocked, setIsAdminLocked] = useState(false);
  const [isTogglingAdminLock, setIsTogglingAdminLock] = useState(false);
  const [isRefreshingMetadata, setIsRefreshingMetadata] = useState(false);
  const toast = useToast();
  const { admin } = useUserRole();

  /**
   * Season-scoped TV items (per-season library entries) take their download
   * state from Sonarr's episode files, not Seerr's show-level status: Seerr
   * tracks a show once, so its status cannot distinguish one season from
   * another. When Sonarr data is unavailable, fall back to the Seerr-based
   * show-level status (the previous behavior).
   */
  const seasonNumber = item.seasonNumber;
  const seasonScoped =
    item.mediaType === "tv" &&
    seasonNumber !== undefined &&
    sonarrLoaded &&
    !sonarrError;
  const seasonDownloaded =
    seasonScoped && seasonNumber !== undefined
      ? (sonarrSeasons[item.tmdbId] ?? []).includes(seasonNumber)
      : false;

  /**
   * Determines download status for the item
   */
  const downloadStatus = useMemo(
    () =>
      seasonScoped
        ? seasonDownloaded
          ? ("downloaded" as const)
          : null
        : getItemDownloadStatus(
            item,
            seerrMedia,
          ),
    [item, seerrMedia, seasonScoped, seasonDownloaded],
  );

  const requestState = getMediaRequestState(seerrMedia.find((media): boolean => media.tmdbId === item.tmdbId && media.mediaType === item.mediaType));
  const isRequestActive: boolean = downloadStatus === "downloaded" || ["pending", "processing", "blocklisted"].includes(requestState ?? "");

  const playbackId: string | undefined = useMemo(() => {
    if (seerrError) return undefined;
    return getSeerrPlaybackId(item, seerrMedia);
  }, [item, seerrMedia, seerrError]);

  const canPlay =
    playbackId !== undefined && (!seasonScoped || seasonDownloaded);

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
      if (requestInFlightRef.current || isDownloading || isRequestActive) {
        return;
      }

      try {
        if (seerrError) throw new Error("Refresh Seerr before requesting media.");
        requestInFlightRef.current = true;
        setIsDownloading(true);
        // TV season items request only their own season; show-level TV items
        // and movies request everything (the API/Seerr decides the scope).
        const seasons =
          item.mediaType === "tv" && item.seasonNumber !== undefined
            ? [item.seasonNumber]
            : undefined;
        const result = await SeerrService.requestMedia({ mediaType: item.mediaType, tmdbId: item.tmdbId }, seasons);

        // Refresh Seerr data to update the UI
        const mediaData = await refreshMedia();
        toast(({ submitted: "Request submitted", existing: "Request already exists", available: "Already available", reconciling: "Request outcome is being checked. Refresh before retrying." })[result.outcome], "success");

        // Accepted requests may take time to reach the active download queue.
        if (mediaData && result.outcome !== "reconciling" && !isQueuedOrDownloaded(getStatusFromMediaData(item, mediaData))) {
          await pollForQueuedStatus(item, refreshMedia);
        }
      } catch (error) {
        const errorMessage = ErrorHandler.getUserMessage(error);
        toast(`Failed to add item: ${errorMessage}`, "error");
      } finally {
        requestInFlightRef.current = false;
        setIsDownloading(false);
      }
    },
    [isDownloading, isRequestActive, item, refreshMedia, toast, seerrError],
  );

  /**
   * Handles play button click
   */
  const handlePlayClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (playbackId) {
        try { JellyfinService.openForPlayback(playbackId); } catch (error) {
          toast(ErrorHandler.getUserMessage(error), "error");
        }
      }
    },
    [playbackId, toast],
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
   * Handles add to ranking button click
   */
  const handleAddToRankingClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setIsAddToRankingModalOpen(true);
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
  // Add to list is available for all items that can be added to lists.
  if (onAddToList && lists) {
    overlayMenuItems.push({
      id: "add-to-list",
      icon: "fas fa-list",
      label: "Add to list",
      onClick: handleAddToListClick,
    });
  }
  // Add to ranking mirrors add to list for rankings.
  if (onAddToRanking && rankings) {
    overlayMenuItems.push({
      id: "add-to-ranking",
      icon: "fas fa-ranking-star",
      label: "Add to ranking",
      onClick: handleAddToRankingClick,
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
      {!isRequestActive && (
        <button
          type="button"
          className="poster__download"
          onClick={handleDownloadClick}
           disabled={isDownloading || !!seerrError}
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
          aria-label="Play in Jellyfin"
          title="Play in Jellyfin"
        >
          <i className="fas fa-play" />
        </button>
      )}
      {/* Top-right action group: hover-revealed status buttons + 3-dot menu */}
      <div className="poster__actions">
        {recommendationBadge && (
          <span
            className="poster__recommendation-badge"
            title={`Recommended because you rated these highly: ${recommendationBadge.seeds.join(", ")}`}
          >
            <i className="fas fa-heart" aria-hidden="true" />
            {recommendationBadge.count}
          </span>
        )}
        {onStatusChange && (
          <div className="poster__actions-secondary">
            {/* Movies: toggle watched / to-watch */}
            {item.mediaType === "movie" && (
              <button
                type="button"
                className="poster__actions__button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStatusChange(
                    item.id,
                    item.status === ITEM_STATUS.WATCHED
                      ? ITEM_STATUS.TO_WATCH
                      : ITEM_STATUS.WATCHED,
                  );
                }}
                aria-label={
                  item.status === ITEM_STATUS.WATCHED
                    ? "Mark as to watch"
                    : "Mark as watched"
                }
                title={
                  item.status === ITEM_STATUS.WATCHED
                    ? "Mark as to watch"
                    : "Mark as watched"
                }
              >
                <i
                  className={
                    item.status === ITEM_STATUS.WATCHED
                      ? "fas fa-redo"
                      : "fas fa-check"
                  }
                  aria-hidden="true"
                />
              </button>
            )}
            {/* TV series: start/stop watching */}
            {item.mediaType === "tv" && (
              <button
                type="button"
                className="poster__actions__button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStatusChange(
                    item.id,
                    item.status === ITEM_STATUS.WATCHING
                      ? ITEM_STATUS.TO_WATCH
                      : ITEM_STATUS.WATCHING,
                  );
                }}
                aria-label={
                  item.status === ITEM_STATUS.WATCHING
                    ? "Stop watching"
                    : "Start watching"
                }
                title={
                  item.status === ITEM_STATUS.WATCHING
                    ? "Stop watching"
                    : "Start watching"
                }
              >
                <i
                  className={
                    item.status === ITEM_STATUS.WATCHING
                      ? "fas fa-pause"
                      : "fas fa-play"
                  }
                  aria-hidden="true"
                />
              </button>
            )}
            {/* TV series: mark as watched / to-watch (when watching) */}
            {item.mediaType === "tv" && item.status === ITEM_STATUS.WATCHING && (
              <button
                type="button"
                className="poster__actions__button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStatusChange(item.id, ITEM_STATUS.WATCHED);
                }}
                aria-label="Mark as watched"
                title="Mark as watched"
              >
                <i className="fas fa-check" aria-hidden="true" />
              </button>
            )}
            {/* TV series: mark as to-watch (when watched) */}
            {item.mediaType === "tv" && item.status === ITEM_STATUS.WATCHED && (
              <button
                type="button"
                className="poster__actions__button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStatusChange(item.id, ITEM_STATUS.TO_WATCH);
                }}
                aria-label="Mark as to watch"
                title="Mark as to watch"
              >
                <i className="fas fa-redo" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {onAddToLibrary && !onStatusChange && !inLibrary && (
          <button
            type="button"
            className="poster__actions__button"
            onClick={(e) => {
              e.stopPropagation();
              if (onAddToLibrary) {
                setIsAddingToLibrary(true);
                onAddToLibrary(item.tmdbId, item.mediaType)
                  .then(() => toast("Item added to library", "success"))
                  .catch((error) => {
                    const errorMessage =
                      error instanceof Error
                        ? error.message
                        : "Failed to add item to library";
                    toast(errorMessage, "error");
                  })
                  .finally(() => setIsAddingToLibrary(false));
              }
            }}
            aria-label="Add to library"
            title="Add to library"
            disabled={isAddingToLibrary}
          >
            <i
              className={
                isAddingToLibrary
                  ? "fas fa-spinner fa-spin"
                  : "fas fa-plus"
              }
              aria-hidden="true"
            />
          </button>
        )}
        <TileMenu items={overlayMenuItems} ariaLabel="Item actions" />
      </div>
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
      />

      {onAddToList && lists && (
        <AddToListModal
          isOpen={isAddToListModalOpen}
          onClose={() => setIsAddToListModalOpen(false)}
          item={item}
          lists={lists}
          loading={listsLoading}
          onAddToList={onAddToList}
          onRemoveFromList={onRemoveFromList}
        />
      )}

      {onAddToRanking && rankings && (
        <AddToRankingModal
          isOpen={isAddToRankingModalOpen}
          onClose={() => setIsAddToRankingModalOpen(false)}
          item={item}
          rankings={rankings}
          loading={rankingsLoading}
          onAddToRanking={onAddToRanking}
          onRemoveFromRanking={onRemoveFromRanking}
        />
      )}
    </>
  );
};

/**
 * Memoized Poster component to prevent unnecessary re-renders
 */
export const Poster = React.memo(PosterComponent);
