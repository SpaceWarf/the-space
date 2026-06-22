import { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { ROUTES } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import { useLibraryItems } from "../../features/library";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { PlexService } from "../../services/plex";
import { RadarrService } from "../../services/radarr";
import { SonarrService } from "../../services/sonarr";
import { TmdbService } from "../../services/tmdb";
import type { Item, ItemStatus } from "../../state/item";
import { ErrorHandler } from "../../utils/errorHandler";
import {
  getStatusFromMediaData,
  isQueuedOrDownloaded,
  pollForQueuedStatus,
} from "../../utils/pollForQueuedStatus";
import { PageWrapper } from "../page-wrapper";
import { ItemActions } from "./components/ItemActions";
import { ItemDetails } from "./components/ItemDetails";
import { ItemHeader } from "./components/ItemHeader";
import { useItemDownloadStatus } from "./hooks/useItemDownloadStatus";
import "./item-detail.scss";

/**
 * Item detail page component
 * Displays detailed information about a library item
 */
export function ItemDetail() {
  const { tmdbId } = useParams<{ tmdbId: string }>();
  const navigate = useNavigate();
  const { items, refreshItems } = useLibraryItems();
  const toast = useToast();
  const {
    radarrMovies,
    sonarrSeries,
    radarrQueue,
    sonarrQueue,
    plexLibraryItems,
    refreshRadarrSonarr,
    userData,
  } = useContext(DataContext);

  const [item, setItem] = useState<Item | null>(null);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [deleteLockCount, setDeleteLockCount] = useState<number>(0);
  const [isAdminLocked, setIsAdminLocked] = useState<boolean>(false);

  /**
   * Finds the item in the library by TMDB ID
   */
  useEffect(() => {
    if (!tmdbId || !items.length) {
      return;
    }

    const foundItem = items.find((i) => i.tmdbId.toString() === tmdbId);
    setItem(foundItem || null);
  }, [tmdbId, items]);

  /**
   * Get download status and related information
   */
  const { matchingPlexItem, downloaderId, canPlay, isInDownloader } =
    useItemDownloadStatus(
      item,
      radarrMovies,
      sonarrSeries,
      radarrQueue,
      sonarrQueue,
      plexLibraryItems
    );

  /**
   * Handles status change
   */
  const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
    try {
      await FirestoreService.updateItem(itemId, { status: newStatus });
      await refreshItems();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Item Status Update");
      toast(errorMessage, "error");
    }
  };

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
            item.mediaType
          );
        } catch (error) {
          // Log error but don't fail the import if request creation fails
          ErrorHandler.handle(error, "Create Import Request");
        }
      }

      // Refresh Radarr/Sonarr data to update the UI
      const mediaData = await refreshRadarrSonarr();
      toast("Item added to download queue", "success");

      // Radarr/Sonarr grab releases asynchronously, so the item is usually not
      // in the queue yet. Poll a few times so the UI reflects the queued status
      // once the torrent is picked up.
      if (!isQueuedOrDownloaded(getStatusFromMediaData(item, mediaData))) {
        await pollForQueuedStatus(item, refreshRadarrSonarr);
      }
    } catch (error) {
      const errorMessage = ErrorHandler.getUserMessage(error);
      toast(`Failed to add item: ${errorMessage}`, "error");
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
  const handleDeleteClick = async () => {
    if (item) {
      setDeleteItemId(item.id);
      // Fetch delete lock count
      try {
        const lock = await FirestoreService.getDeleteLock(item.tmdbId);
        setDeleteLockCount(lock?.count ?? 0);
        setIsAdminLocked(lock?.adminLocked ?? false);
      } catch (error) {
        ErrorHandler.handle(error, "Get Delete Lock");
        setDeleteLockCount(0);
        setIsAdminLocked(false);
      }
    }
  };

  /**
   * Handles deleting files only
   */
  const handleDeleteFiles = async () => {
    if (!item || !deleteItemId || !downloaderId) {
      return;
    }

    try {
      setIsDeleting(true);
      if (item.mediaType === "movie") {
        await RadarrService.deleteMovie(downloaderId, true);
      } else {
        await SonarrService.deleteSeries(downloaderId, true);
      }
      // Delete import requests since user no longer wants to import this item
      await FirestoreService.deleteImportRequestsByItem(
        item.tmdbId,
        item.mediaType
      );
      await refreshRadarrSonarr();
      setDeleteItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.getUserMessage(error);
      toast(`Failed to delete files: ${errorMessage}`, "error");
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
      navigate(ROUTES.LIBRARY);
    } catch (error) {
      const errorMessage = ErrorHandler.getUserMessage(error);
      toast(`Failed to delete item: ${errorMessage}`, "error");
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
      navigate(ROUTES.LIBRARY);
    } catch (error) {
      const errorMessage = ErrorHandler.getUserMessage(error);
      toast(`Failed to delete item: ${errorMessage}`, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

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
              onClick={() => navigate(ROUTES.LIBRARY)}
            >
              Back to Library
            </button>
          </div>
        </div>
      </PageWrapper>
    );
  }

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
              onClick={() => navigate(ROUTES.LIBRARY)}
            >
              <i className="fas fa-arrow-left" />
              <span>Back</span>
            </button>
          </div>

          {/* Main Content */}
          <div className="item-detail__content">
            <ItemHeader item={item} />

            {/* Actions */}
            <ItemActions
              item={item}
              isInDownloader={isInDownloader}
              canPlay={canPlay}
              isDownloading={isDownloading}
              onDownload={handleDownloadClick}
              onPlay={handlePlayClick}
              onStatusChange={handleStatusChange}
              onDelete={handleDeleteClick}
            />

            {/* Full Details */}
            <ItemDetails item={item} />
          </div>
        </div>

        {/* Delete Confirmation Modal */}
        <DeleteConfirmModal
          isOpen={deleteItemId !== null}
          itemTitle={item.title}
          hasDownloadedFiles={isInDownloader}
          deleteLockCount={deleteLockCount}
          isAdminLocked={isAdminLocked}
          itemStatus={item.status}
          itemTmdbId={item.tmdbId}
          userItems={items}
          itemMediaType={item.mediaType}
          onClose={() => {
            setDeleteItemId(null);
            setDeleteLockCount(0);
            setIsAdminLocked(false);
          }}
          onDeleteFiles={handleDeleteFiles}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onDeleteBoth={handleDeleteBoth}
          isDeleting={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}
