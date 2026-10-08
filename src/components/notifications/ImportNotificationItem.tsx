import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { ITEM_STATUS } from "../../constants/status";
import { DataContext } from "../../contexts/DataContext";
import { formatRuntime } from "../../features/library/components/AddItemModal/utils";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { findJellyfinItem } from "../../utils/jellyfinMatching";
import { JellyfinService } from "../../services/jellyfin";
import { TmdbService } from "../../services/tmdb";
import type { Item } from "../../state/item";
import type { Notification } from "../../state/notification";
import { ErrorHandler } from "../../utils/errorHandler";
import { Spinner } from "../spinner/spinner";
import "./notifications-dropdown.scss";

type ImportNotificationItemProps = {
  notification: Notification;
  onDismiss: () => void;
};

/**
 * ImportNotificationItem component
 * Displays an import notification with dismiss functionality
 */
export function ImportNotificationItem({
  notification,
  onDismiss,
}: ImportNotificationItemProps) {
  const {
    items,
    userData,
    refreshRadarrSonarr,
    refreshItems,
    jellyfinLibraryItems,
    jellyfinError,
    radarrMovies,
    sonarrSeries,
  } = useContext(DataContext);
  const toast = useToast();
  const [isAddingToLibrary, setIsAddingToLibrary] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const playbackWindowRef = useRef<Window | null>(null);
  useEffect(() => (): void => { playbackWindowRef.current?.close(); }, []);

  /**
   * Gets the library item if it exists
   */
  const libraryItem = useMemo(() => {
    if (!notification.importData) {
      return undefined;
    }
    const { tmdbId, mediaType } = notification.importData;
    return items.find(
      (item) => item.tmdbId === tmdbId && item.mediaType === mediaType
    ) as Item | undefined;
  }, [items, notification.importData]);

  /**
   * Checks if the item is in the user's library
   */
  const isInLibrary = !!libraryItem;

  const matchingJellyfinItem = useMemo(() => {
    if (!libraryItem || jellyfinError) return undefined;
    const downloaderTitle: string | undefined = libraryItem.mediaType === "movie"
      ? radarrMovies.find(movie => movie.tmdbId === libraryItem.tmdbId)?.title
      : sonarrSeries.find(series => series.tmdbId === libraryItem.tmdbId)?.title;
    return findJellyfinItem(libraryItem, jellyfinLibraryItems, downloaderTitle);
  }, [libraryItem, jellyfinLibraryItems, jellyfinError, radarrMovies, sonarrSeries]);

  /**
   * Automatically opens item for playback when it becomes available after refresh
   */
  useEffect(() => {
    if (shouldAutoPlay && matchingJellyfinItem) {
      const openAndDismiss = async () => {
        try {
          const target: Window | null = playbackWindowRef.current;
          if (!target || target.closed) throw new Error("Playback tab was closed.");
          target.location.replace(JellyfinService.getPlaybackUrl(matchingJellyfinItem.id));
          playbackWindowRef.current = null;
          setShouldAutoPlay(false);

          // Dismiss the notification
          await FirestoreService.dismissNotification(notification.id);
          onDismiss();

          toast("Opening for playback", "success");
        } catch (error) {
          const errorMessage = ErrorHandler.handle(
            error,
            "Open Item for Playback"
          );
          toast(errorMessage, "error");
          playbackWindowRef.current?.close();
          playbackWindowRef.current = null;
          setShouldAutoPlay(false);
        }
      };

      openAndDismiss();
    }

    // Clear the auto-play flag after 5 seconds if item doesn't become available
    if (shouldAutoPlay && !matchingJellyfinItem) {
      const timeoutId = setTimeout(() => {
        setShouldAutoPlay(false);
        playbackWindowRef.current?.close();
        playbackWindowRef.current = null;
        toast("Item not available for playback after refresh", "error");
      }, 5000);

      return () => {
        clearTimeout(timeoutId);
      };
    }
  }, [shouldAutoPlay, matchingJellyfinItem, toast, notification.id, onDismiss]);

  if (!notification.importData) {
    return null;
  }

  const { title, service, mediaType, year, tmdbId } = notification.importData;

  /**
   * Handles dismissing the notification
   */
  const handleDismiss = async () => {
    try {
      await FirestoreService.dismissNotification(notification.id);
      onDismiss();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Dismiss Notification");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles adding the item to the library
   */
  const handleAddToLibrary = async () => {
    if (!userData || isAddingToLibrary) {
      return;
    }

    try {
      setIsAddingToLibrary(true);

      // Enrich the item from TMDB to get full details
      const enrichedItem = await TmdbService.enrichItemFromId(
        tmdbId,
        mediaType
      );

      // Create the item in the library
      const itemData: Omit<
        import("../../state/item").Item,
        "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
      > = {
        ...enrichedItem,
        status: ITEM_STATUS.TO_WATCH,
      };

      await FirestoreService.createItem(userData.id, itemData);
      await refreshItems();

      // Refresh media data
      await refreshRadarrSonarr();

      // Dismiss the notification
      await FirestoreService.dismissNotification(notification.id);
      onDismiss();

      toast(`${title} added to library`, "success");
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Add Item to Library");
      toast(errorMessage, "error");
    } finally {
      setIsAddingToLibrary(false);
    }
  };

  /**
   * Handles opening the item for playback
   * If the item is not playable, refreshes media data first, then opens for playback
   */
  const handlePlayClick = async () => {
    if (isRefreshing) {
      return;
    }

    // If already playable, open immediately
    if (matchingJellyfinItem) {
      try {
        JellyfinService.openForPlayback(matchingJellyfinItem);

        // Dismiss the notification
        await FirestoreService.dismissNotification(notification.id);
        onDismiss();
      } catch (error) {
        const errorMessage = ErrorHandler.handle(
          error,
          "Open Item for Playback"
        );
        toast(errorMessage, "error");
      }
      return;
    }

    // If not playable, refresh media data first
    try {
      playbackWindowRef.current = JellyfinService.reservePlaybackWindow();
      setIsRefreshing(true);
      const data = await refreshRadarrSonarr();
      if (!data || data.jellyfin.error) throw new Error(data?.jellyfin.error ?? "Unable to refresh media services.");
      setShouldAutoPlay(true);

      // The useEffect will automatically open the item when matchingJellyfinItem becomes available
      // If it doesn't become available, the user will see the button enabled when it does
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Refresh Media Data");
      toast(errorMessage, "error");
      playbackWindowRef.current?.close();
      playbackWindowRef.current = null;
      setShouldAutoPlay(false);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <li className="notifications-dropdown__item" role="listitem">
      <div className="notifications-dropdown__item-content">
        {isInLibrary && libraryItem ? (
          <div className="notifications-dropdown__import-preview">
            <div className="notifications-dropdown__import-poster">
              <img
                src={TmdbService.getImageUrl(libraryItem.posterPath, "w185")}
                alt={libraryItem.title}
                className="notifications-dropdown__import-poster-image"
              />
            </div>
            <div className="notifications-dropdown__import-info">
              <p className="notifications-dropdown__sender-name">
                Download Completed
              </p>
              <p className="notifications-dropdown__import-title">
                {libraryItem.title}
                {libraryItem.releaseDate && (
                  <span className="notifications-dropdown__import-year">
                    {" "}
                    ({new Date(libraryItem.releaseDate).getFullYear()})
                  </span>
                )}
              </p>
              <div className="notifications-dropdown__import-meta">
                {libraryItem.voteAverage && (
                  <div className="notifications-dropdown__import-rating">
                    <i className="fas fa-star" aria-hidden="true" />
                    <span>{libraryItem.voteAverage.toFixed(1)}</span>
                  </div>
                )}
                {libraryItem.mediaType === "movie" && libraryItem.runtime && (
                  <div className="notifications-dropdown__import-runtime">
                    <i className="fas fa-clock" aria-hidden="true" />
                    <span>{formatRuntime(libraryItem.runtime)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="notifications-dropdown__sender">
            <div className="notifications-dropdown__sender-avatar">
              <i
                className={`fas ${service === "radarr" ? "fa-film" : "fa-tv"}`}
                aria-hidden="true"
              />
            </div>
            <div className="notifications-dropdown__sender-info">
              <p className="notifications-dropdown__sender-name">
                Download Completed
              </p>
              <p className="notifications-dropdown__request-text">
                {title} ({year})
              </p>
            </div>
          </div>
        )}
        <div className="notifications-dropdown__actions">
          {!isInLibrary ? (
            <button
              type="button"
              className="notifications-dropdown__action notifications-dropdown__action--accept"
              onClick={handleAddToLibrary}
              disabled={isAddingToLibrary}
              aria-label="Add to library"
            >
              {isAddingToLibrary ? (
                <Spinner size="small" variant="dots" />
              ) : (
                <>
                  <i className="fas fa-plus" aria-hidden="true" />
                  <span>Add to Library</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              className="notifications-dropdown__action notifications-dropdown__action--accept"
              onClick={handlePlayClick}
              disabled={isRefreshing}
              aria-label="Open for playback"
            >
              {isRefreshing ? (
                <Spinner size="small" variant="dots" />
              ) : (
                <>
                  <i className="fas fa-play" aria-hidden="true" />
                  <span>Play</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            className="notifications-dropdown__action notifications-dropdown__action--dismiss"
            onClick={handleDismiss}
            aria-label="Dismiss notification"
          >
            <i className="fas fa-times" aria-hidden="true" />
            <span>Dismiss</span>
          </button>
        </div>
      </div>
    </li>
  );
}
