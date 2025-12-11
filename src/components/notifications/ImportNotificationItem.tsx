import { useContext, useState } from "react";
import { ITEM_STATUS } from "../../constants/status";
import { DataContext } from "../../contexts/DataContext";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { TmdbService } from "../../services/tmdb";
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
  const { items, userData, refreshRadarrSonarr, refreshItems } =
    useContext(DataContext);
  const toast = useToast();
  const [isAddingToLibrary, setIsAddingToLibrary] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (!notification.importData) {
    return null;
  }

  const { title, service, mediaType, year, tmdbId } = notification.importData;
  const mediaTypeName = mediaType === "movie" ? "Movie" : "TV Series";

  /**
   * Checks if the item is in the user's library
   */
  const isInLibrary = items.some(
    (item) => item.tmdbId === tmdbId && item.mediaType === mediaType
  );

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
   * Handles refreshing media data
   */
  const handleRefreshMedia = async () => {
    if (isRefreshing) {
      return;
    }

    try {
      setIsRefreshing(true);
      await refreshRadarrSonarr();

      // Dismiss the notification
      await FirestoreService.dismissNotification(notification.id);
      onDismiss();

      toast("Media data refreshed", "success");
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Refresh Media Data");
      toast(errorMessage, "error");
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <li className="notifications-dropdown__item" role="listitem">
      <div className="notifications-dropdown__item-content">
        <div className="notifications-dropdown__sender">
          <div className="notifications-dropdown__sender-avatar">
            <i
              className={`fas ${service === "radarr" ? "fa-film" : "fa-tv"}`}
              aria-hidden="true"
            />
          </div>
          <div className="notifications-dropdown__sender-info">
            <p className="notifications-dropdown__sender-name">
              New {mediaTypeName} Added On Server
            </p>
            <p className="notifications-dropdown__request-text">
              {title} ({year})
            </p>
          </div>
        </div>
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
              onClick={handleRefreshMedia}
              disabled={isRefreshing}
              aria-label="Refresh media data"
            >
              {isRefreshing ? (
                <Spinner size="small" variant="dots" />
              ) : (
                <>
                  <i className="fas fa-sync-alt" aria-hidden="true" />
                  <span>Refresh</span>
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
