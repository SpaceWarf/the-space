import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { DataContext } from "../../contexts/DataContext";
import { FirestoreService } from "../../services/firestore";
import type { FriendRequest } from "../../state/friend-request";
import type { ShareRequest } from "../../state/share-request";
import type { User } from "../../state/user";
import { ErrorHandler } from "../../utils/errorHandler";
import { useToast } from "../../hooks";
import { UI_CONSTANTS } from "../../constants/ui";
import { ShareRequestItem } from "./ShareRequestItem";
import { FriendRequestItem } from "./FriendRequestItem";
import { ImportNotificationItem } from "./ImportNotificationItem";
import "./notifications-dropdown.scss";

type NotificationsDropdownProps = {
  isOpen: boolean;
  onClose: () => void;
};

/**
 * NotificationsDropdown component
 * Displays pending share requests and friend requests with accept/deny actions
 */
export function NotificationsDropdown({
  isOpen,
  onClose,
}: NotificationsDropdownProps) {
  const { shareRequests, friendRequests, notifications, allUsers, userData } = useContext(DataContext);
  const toast = useToast();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [processingShareRequestId, setProcessingShareRequestId] = useState<string | null>(null);
  const [processingFriendRequestId, setProcessingFriendRequestId] = useState<string | null>(null);
  const [isDismissingAll, setIsDismissingAll] = useState(false);

  /**
   * Gets pending share requests for the current user
   */
  const pendingShareRequests = useMemo(() => {
    if (!userData) {
      return [];
    }
    return shareRequests.filter(
      (req) =>
        req.status === "pending" &&
        req.toUserId === userData.id &&
        !req.deleted
    );
  }, [shareRequests, userData]);

  /**
   * Gets pending friend requests for the current user (received)
   */
  const pendingFriendRequests = useMemo(() => {
    if (!userData) {
      return [];
    }
    return friendRequests.filter(
      (req) =>
        req.status === "pending" &&
        req.toUserId === userData.id &&
        !req.deleted
    );
  }, [friendRequests, userData]);

  /**
   * Gets user who sent each share request
   */
  const shareRequestWithUsers = useMemo(() => {
    return pendingShareRequests.map((req) => {
      const sender = allUsers.find((u) => u.id === req.fromUserId);
      return {
        shareRequest: req,
        sender: sender || null,
      };
    });
  }, [pendingShareRequests, allUsers]);

  /**
   * Gets user who sent each friend request
   */
  const friendRequestWithUsers = useMemo(() => {
    return pendingFriendRequests.map((req) => {
      const sender = allUsers.find((u) => u.id === req.fromUserId);
      return {
        friendRequest: req,
        sender: sender || null,
      };
    });
  }, [pendingFriendRequests, allUsers]);


  /**
   * Handles accepting a share request
   */
  const handleAcceptShareRequest = async (shareRequest: ShareRequest) => {
    if (processingShareRequestId) {
      return;
    }

    try {
      setProcessingShareRequestId(shareRequest.id);
      await FirestoreService.acceptShareRequest(shareRequest.id);
      const itemType = shareRequest.rankingId ? "Ranking" : "Collection";
      toast(`${itemType} share request accepted`, "success");
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Accept Share Request");
      toast(errorMessage, "error");
    } finally {
      setProcessingShareRequestId(null);
    }
  };

  /**
   * Handles denying a share request
   */
  const handleDenyShareRequest = async (shareRequest: ShareRequest) => {
    if (processingShareRequestId) {
      return;
    }

    try {
      setProcessingShareRequestId(shareRequest.id);
      await FirestoreService.denyShareRequest(shareRequest.id);
      toast("Share request denied", "success");
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Deny Share Request");
      toast(errorMessage, "error");
    } finally {
      setProcessingShareRequestId(null);
    }
  };

  /**
   * Handles accepting a friend request
   */
  const handleAcceptFriendRequest = async (friendRequest: FriendRequest) => {
    if (processingFriendRequestId) {
      return;
    }

    try {
      setProcessingFriendRequestId(friendRequest.id);
      await FirestoreService.acceptFriendRequest(
        friendRequest.id,
        friendRequest.fromUserId,
        friendRequest.toUserId
      );
      toast("Friend request accepted", "success");
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Accept Friend Request");
      toast(errorMessage, "error");
    } finally {
      setProcessingFriendRequestId(null);
    }
  };

  /**
   * Handles denying a friend request
   */
  const handleDenyFriendRequest = async (friendRequest: FriendRequest) => {
    if (processingFriendRequestId) {
      return;
    }

    try {
      setProcessingFriendRequestId(friendRequest.id);
      await FirestoreService.denyFriendRequest(
        friendRequest.id,
        friendRequest.fromUserId,
        friendRequest.toUserId
      );
      toast("Friend request denied", "success");
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Deny Friend Request");
      toast(errorMessage, "error");
    } finally {
      setProcessingFriendRequestId(null);
    }
  };

  /**
   * Closes dropdown when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  /**
   * Gets user initials for display
   */
  const getUserInitials = (user: User | null): string => {
    if (!user?.name) {
      return "U";
    }
    const name = user.name.trim();
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  /**
   * Gets undismissed import notifications for the current user
   */
  const importNotifications = useMemo(() => {
    if (!userData) {
      return [];
    }
    return notifications.filter(
      (notif) =>
        notif.type === "import" &&
        notif.userId === userData.id &&
        !notif.dismissed &&
        !notif.deleted
    );
  }, [notifications, userData]);

  const pendingCount =
    pendingShareRequests.length +
    pendingFriendRequests.length +
    importNotifications.length;

  /**
   * Handles dismissing an import notification
   */
  const handleDismissImportNotification = useCallback(() => {
    // The notification will be updated via the real-time listener
  }, []);

  /**
   * Handles dismissing all notifications
   */
  const handleDismissAll = async () => {
    if (isDismissingAll || pendingCount === 0) {
      return;
    }

    try {
      setIsDismissingAll(true);

      // Dismiss all import notifications
      const importDismissPromises = importNotifications.map((notif) =>
        FirestoreService.dismissNotification(notif.id)
      );

      // Deny all share requests
      const shareDenyPromises = pendingShareRequests.map((req) =>
        FirestoreService.denyShareRequest(req.id)
      );

      // Deny all friend requests
      const friendDenyPromises = pendingFriendRequests.map((req) =>
        FirestoreService.denyFriendRequest(
          req.id,
          req.fromUserId,
          req.toUserId
        )
      );

      // Execute all dismissals in parallel
      await Promise.all([
        ...importDismissPromises,
        ...shareDenyPromises,
        ...friendDenyPromises,
      ]);

      toast("All notifications dismissed", "success");
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Dismiss All Notifications");
      toast(errorMessage, "error");
    } finally {
      setIsDismissingAll(false);
    }
  };

  // Combine and sort notifications by creation date (newest first)
  const allNotifications = useMemo(() => {
    const shareNotifications = shareRequestWithUsers.map(({ shareRequest, sender }) => ({
      type: "share" as const,
      id: shareRequest.id,
      createdAt: shareRequest.createdAt,
      shareRequest,
      sender,
    }));

    const friendNotifications = friendRequestWithUsers.map(({ friendRequest, sender }) => ({
      type: "friend" as const,
      id: friendRequest.id,
      createdAt: friendRequest.createdAt,
      friendRequest,
      sender,
    }));

    const importNotifs = importNotifications.map((notif) => ({
      type: "import" as const,
      id: notif.id,
      createdAt: notif.createdAt,
      notification: notif,
    }));

    return [...shareNotifications, ...friendNotifications, ...importNotifs].sort((a, b) => {
      const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
      const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
      return dateB - dateA; // Newest first
    });
  }, [shareRequestWithUsers, friendRequestWithUsers, importNotifications]);

  return (
    <div className="notifications-dropdown" ref={dropdownRef}>
      <div className="notifications-dropdown__header">
        <div className="notifications-dropdown__header-content">
          <h3 className="notifications-dropdown__title">Notifications</h3>
          {pendingCount > 0 && (
            <span className="notifications-dropdown__count" aria-label={`${pendingCount} pending notification${pendingCount !== 1 ? "s" : ""}`}>
              {pendingCount > UI_CONSTANTS.BADGE_MAX_COUNT
                ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                : pendingCount}
            </span>
          )}
        </div>
        {pendingCount > 0 && (
          <button
            type="button"
            className="notifications-dropdown__dismiss-all"
            onClick={handleDismissAll}
            disabled={isDismissingAll}
            aria-label="Dismiss all notifications"
          >
            {isDismissingAll ? (
              <i className="fas fa-spinner fa-spin" aria-hidden="true" />
            ) : (
              <>
                <i className="fas fa-times-circle" aria-hidden="true" />
                <span>Dismiss All</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="notifications-dropdown__content">
        {pendingCount === 0 ? (
          <div className="notifications-dropdown__empty">
            <i className="fas fa-bell-slash" aria-hidden="true" />
            <p>No pending notifications</p>
          </div>
        ) : (
          <ul className="notifications-dropdown__list" role="list">
            {allNotifications.map((notification) => {
              if (notification.type === "share") {
                return (
                  <ShareRequestItem
                    key={notification.id}
                    shareRequest={notification.shareRequest}
                    sender={notification.sender}
                    isProcessing={processingShareRequestId === notification.id}
                    onAccept={handleAcceptShareRequest}
                    onDeny={handleDenyShareRequest}
                    getUserInitials={getUserInitials}
                  />
                );
              } else if (notification.type === "friend") {
                return (
                  <FriendRequestItem
                    key={notification.id}
                    friendRequest={notification.friendRequest}
                    sender={notification.sender}
                    isProcessing={processingFriendRequestId === notification.id}
                    onAccept={handleAcceptFriendRequest}
                    onDeny={handleDenyFriendRequest}
                    getUserInitials={getUserInitials}
                  />
                );
              } else if (notification.type === "import") {
                return (
                  <ImportNotificationItem
                    key={notification.id}
                    notification={notification.notification}
                    onDismiss={handleDismissImportNotification}
                  />
                );
              }
              return null;
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

