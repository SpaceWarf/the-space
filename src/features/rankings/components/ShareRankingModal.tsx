import { useContext, useEffect, useMemo, useState } from "react";
import { BaseModal } from "../../../components/modal";
import { Spinner } from "../../../components/spinner/spinner";
import { FRIEND_REQUEST_STATUS } from "../../../constants";
import { DataContext } from "../../../contexts/DataContext";
import { useToast } from "../../../hooks";
import { FirestoreService } from "../../../services/firestore";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/share-ranking-modal.scss";

type ShareRankingModalProps = {
  isOpen: boolean;
  onClose: () => void;
  ranking: Ranking;
  onShare?: () => Promise<void>; // Optional - kept for backward compatibility but not used
};

/**
 * ShareRankingModal component
 * Modal for sharing a ranking with friends
 */
export function ShareRankingModal({
  isOpen,
  onClose,
  ranking,
}: ShareRankingModalProps) {
  const { userData, allUsers, friendRequests, shareRequests } = useContext(DataContext);
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [sharingFriendId, setSharingFriendId] = useState<string | null>(null);
  const [unsharingFriendId, setUnsharingFriendId] = useState<string | null>(null);
  const [cancelingRequestId, setCancelingRequestId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Track friends we've just shared with in this session (optimistic update)
  const [recentlySharedFriendIds, setRecentlySharedFriendIds] = useState<Set<string>>(new Set());
  // Track friends we've just unshared in this session (optimistic update)
  const [recentlyUnsharedFriendIds, setRecentlyUnsharedFriendIds] = useState<Set<string>>(new Set());

  /**
   * Gets share requests for this ranking (where current user is owner)
   */
  const shareRequestsForThisRanking = useMemo(() => {
    if (!userData || !ranking.id) {
      return [];
    }
    return shareRequests.filter(
      (req) =>
        req.rankingId === ranking.id &&
        req.fromUserId === userData.id &&
        (req.status === "pending" || req.status === "accepted") &&
        !req.deleted
    );
  }, [shareRequests, ranking.id, userData]);

  /**
   * Resets form when modal opens/closes
   */
  useEffect(() => {
    if (isOpen) {
      setSearchQuery("");
      setError(null);
      setSharingFriendId(null);
      setUnsharingFriendId(null);
      // Don't reset recentlySharedFriendIds/recentlyUnsharedFriendIds - keep them until modal closes
    } else {
      // Reset recently shared/unshared when modal closes
      setRecentlySharedFriendIds(new Set());
      setRecentlyUnsharedFriendIds(new Set());
    }
  }, [isOpen]);

  /**
   * Gets friendships (accepted friend requests) from cached friend requests
   */
  const friendships = useMemo(() => {
    if (!userData) {
      return [];
    }
    return friendRequests.filter(
      (req) =>
        ((req.fromUserId === userData.id && req.toUserId !== userData.id) ||
          (req.toUserId === userData.id && req.fromUserId !== userData.id)) &&
        req.status === FRIEND_REQUEST_STATUS.ACCEPTED &&
        !req.deleted
    );
  }, [friendRequests, userData]);

  /**
   * Gets friends list from friendships
   */
  const friends = useMemo(() => {
    if (!userData) {
      return [];
    }
    const friendIds = new Set<string>();
    friendships.forEach((friendship) => {
      if (friendship.fromUserId === userData.id) {
        friendIds.add(friendship.toUserId);
      } else {
        friendIds.add(friendship.fromUserId);
      }
    });
    return allUsers.filter((user) => friendIds.has(user.id));
  }, [friendships, allUsers, userData]);

  /**
   * Gets already shared friend IDs and their ShareRequest IDs for this ranking
   * Uses shareRequestsForThisRanking (where current user is owner) and recently shared friends (optimistic update)
   * Excludes recently unshared friends and pending requests
   */
  const sharedFriendsMap = useMemo(() => {
    const map = new Map<string, string>(); // friendId -> shareRequestId
    
    // Get pending friend IDs to exclude them from shared map
    const pendingFriendIds = new Set<string>();
    shareRequestsForThisRanking
      .filter((req) => req.status === "pending")
      .forEach((req) => {
        pendingFriendIds.add(req.toUserId);
      });
    // Also include recently shared friends as pending (optimistic update)
    recentlySharedFriendIds.forEach((friendId) => {
      pendingFriendIds.add(friendId);
    });
    
    // Add from database (accepted share requests)
    shareRequestsForThisRanking
      .filter((req) => req.status === "accepted")
      .forEach((req) => {
        // Only add if not recently unshared and not pending
        if (!recentlyUnsharedFriendIds.has(req.toUserId) && !pendingFriendIds.has(req.toUserId)) {
          map.set(req.toUserId, req.id);
        }
      });
    
    // Add recently shared only if they're accepted (not pending)
    recentlySharedFriendIds.forEach((friendId) => {
      if (!map.has(friendId) && !recentlyUnsharedFriendIds.has(friendId) && !pendingFriendIds.has(friendId)) {
        // Find the actual shareRequestId if it exists (must be accepted)
        const shareRequest = shareRequestsForThisRanking.find(
          (req) => req.toUserId === friendId && req.status === "accepted"
        );
        if (shareRequest) {
          map.set(friendId, shareRequest.id);
        }
        // Don't add pending requests to shared map
      }
    });
    
    return map;
  }, [shareRequestsForThisRanking, recentlySharedFriendIds, recentlyUnsharedFriendIds]);

  /**
   * Gets pending share requests for this ranking (where current user is owner)
   * Maps friendId to shareRequestId
   * Also includes friends in recentlySharedFriendIds (optimistic update) if not already in map
   */
  const pendingShareRequestsMap = useMemo(() => {
    const map = new Map<string, string>(); // friendId -> shareRequestId
    
    // First, add all pending requests from database
    shareRequestsForThisRanking
      .filter((req) => req.status === "pending")
      .forEach((req) => {
        // Only add if not recently unshared
        if (!recentlyUnsharedFriendIds.has(req.toUserId)) {
          map.set(req.toUserId, req.id);
        }
      });
    
    // Then, add recently shared friends (optimistic update)
    // These are friends we just shared with, so they should be pending
    // IMPORTANT: Always add these, even if not in database yet, to show pending state immediately
    recentlySharedFriendIds.forEach((friendId) => {
      // Skip if already in map (from database) or recently unshared
      if (!map.has(friendId) && !recentlyUnsharedFriendIds.has(friendId)) {
        // For optimistic updates (before database updates), use a temporary ID
        map.set(friendId, `temp-pending-${friendId}`);
      }
    });
    
    return map;
  }, [shareRequestsForThisRanking, recentlySharedFriendIds, recentlyUnsharedFriendIds]);

  /**
   * Filters friends based on search query
   */
  const filteredFriends = useMemo(() => {
    if (!searchQuery.trim()) {
      return friends;
    }
    const searchLower = searchQuery.toLowerCase().trim();
    return friends.filter((friend) =>
      friend.name.toLowerCase().includes(searchLower)
    );
  }, [friends, searchQuery]);

  /**
   * Gets user initials for display
   */
  const getUserInitials = (user: User): string => {
    if (!user.name) {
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
   * Handles sharing with a friend
   */
  const handleShare = async (friendId: string) => {
    if (!userData || sharingFriendId) {
      return;
    }

    const friend = allUsers.find((u) => u.id === friendId);
    const friendName = friend?.name || "friend";

    try {
      setSharingFriendId(friendId);
      setError(null);
      await FirestoreService.createShareRequest(undefined, ranking.id, userData.id, friendId);
      
      // Optimistically update UI - mark friend as pending immediately
      setRecentlySharedFriendIds((prev) => new Set([...prev, friendId]));
      
      // Don't call onShare() here - it closes the modal
      // The shareRequests will update via real-time listener
      toast(`Share request sent to ${friendName}`, "success");
    } catch (err) {
      const errorMessage = ErrorHandler.handle(err, "Share Ranking");
      setError(errorMessage);
      toast(errorMessage, "error");
      
      // Remove from recently shared on error (rollback optimistic update)
      setRecentlySharedFriendIds((prev) => {
        const next = new Set(prev);
        next.delete(friendId);
        return next;
      });
    } finally {
      setSharingFriendId(null);
    }
  };

  /**
   * Handles unsharing with a friend
   */
  const handleUnshare = async (friendId: string, shareRequestId: string) => {
    if (!userData || unsharingFriendId || !shareRequestId || shareRequestId.startsWith('temp-')) {
      return;
    }

    const friend = allUsers.find((u) => u.id === friendId);
    const friendName = friend?.name || "friend";

    try {
      setUnsharingFriendId(friendId);
      setError(null);
      
      // Optimistically update UI - mark friend as unshared immediately
      setRecentlyUnsharedFriendIds((prev) => new Set([...prev, friendId]));
      // Remove from recently shared if it was there
      setRecentlySharedFriendIds((prev) => {
        const next = new Set(prev);
        next.delete(friendId);
        return next;
      });
      
      await FirestoreService.unshareCollection(undefined, ranking.id, userData.id, friendId);
      
      // Don't call onShare() here - it closes the modal
      // The shareRequests will update via real-time listener
      toast(`Ranking unshared from ${friendName}`, "success");
    } catch (err) {
      const errorMessage = ErrorHandler.handle(err, "Unshare Ranking");
      setError(errorMessage);
      toast(errorMessage, "error");
      
      // Remove from recently unshared on error (rollback optimistic update)
      setRecentlyUnsharedFriendIds((prev) => {
        const next = new Set(prev);
        next.delete(friendId);
        return next;
      });
    } finally {
      setUnsharingFriendId(null);
    }
  };

  /**
   * Handles canceling a pending share request
   */
  const handleCancelPending = async (friendId: string, shareRequestId: string) => {
    if (!userData || cancelingRequestId) {
      return;
    }

    const friend = allUsers.find((u) => u.id === friendId);
    const friendName = friend?.name || "friend";

    try {
      setCancelingRequestId(shareRequestId);
      setError(null);

      // If it's an optimistic update (temp ID), just remove from recently shared
      if (shareRequestId.startsWith('temp-')) {
        setRecentlySharedFriendIds((prev) => {
          const next = new Set(prev);
          next.delete(friendId);
          return next;
        });
        toast(`Share request canceled for ${friendName}`, "success");
        return;
      }

      // For real pending requests, deny them
      await FirestoreService.denyShareRequest(shareRequestId);
      
      // Optimistically update UI - remove from recently shared if it was there
      setRecentlySharedFriendIds((prev) => {
        const next = new Set(prev);
        next.delete(friendId);
        return next;
      });
      
      toast(`Share request canceled for ${friendName}`, "success");
    } catch (err) {
      const errorMessage = ErrorHandler.handle(err, "Cancel Share Request");
      setError(errorMessage);
      toast(errorMessage, "error");
    } finally {
      setCancelingRequestId(null);
    }
  };

  /**
   * Handles modal close
   */
  const handleClose = () => {
    if (!sharingFriendId && !unsharingFriendId && !cancelingRequestId) {
      setSearchQuery("");
      setError(null);
      onClose();
    }
  };

  const footer = (
    <button
      type="button"
      className="share-ranking-modal__button share-ranking-modal__button--primary"
      onClick={handleClose}
      disabled={sharingFriendId !== null || unsharingFriendId !== null}
    >
      Close
    </button>
  );

  if (!isOpen) {
    return null;
  }

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Share "${ranking.name}"`}
      footer={footer}
      className="share-ranking-modal"
    >
      <div className="share-ranking-modal__content">
        {error && (
          <div className="share-ranking-modal__error" role="alert">
            {error}
          </div>
        )}

        <div className="share-ranking-modal__search-wrapper">
          <i
            className="fas fa-search share-ranking-modal__search-icon"
            aria-hidden="true"
          />
          <input
            type="text"
            className="share-ranking-modal__search-input"
            placeholder="Search friends..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search friends"
            aria-describedby="share-modal-search-description"
            autoFocus
          />
          <span id="share-modal-search-description" className="sr-only">
            Search your friends to share this ranking with
          </span>
          {searchQuery && (
            <button
              type="button"
              className="share-ranking-modal__search-clear"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <i className="fas fa-times" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="share-ranking-modal__friends">
          {filteredFriends.length === 0 ? (
            <div className="share-ranking-modal__empty">
              {searchQuery
                ? "No friends match your search"
                : "No friends to share with"}
            </div>
          ) : (
            filteredFriends.map((friend) => {
              const shareRequestId = sharedFriendsMap.get(friend.id);
              const pendingShareRequestId = pendingShareRequestsMap.get(friend.id);
              const isAlreadyShared = shareRequestId !== undefined;
              // Check if pending: either in pendingShareRequestsMap or in recentlySharedFriendIds (optimistic update)
              const isPending = pendingShareRequestId !== undefined || recentlySharedFriendIds.has(friend.id);
              const isSharing = sharingFriendId === friend.id;
              const isUnsharing = unsharingFriendId === friend.id;

              return (
                <div
                  key={friend.id}
                  className={`share-ranking-modal__friend ${
                    isAlreadyShared
                      ? "share-ranking-modal__friend--shared"
                      : isPending
                      ? "share-ranking-modal__friend--pending"
                      : ""
                  }`}
                >
                  <div className="share-ranking-modal__friend-info">
                    <div className="share-ranking-modal__friend-avatar">
                      {getUserInitials(friend)}
                    </div>
                    <div className="share-ranking-modal__friend-details">
                      <p className="share-ranking-modal__friend-name">
                        {friend.name}
                      </p>
                      {isAlreadyShared && (
                        <p className="share-ranking-modal__friend-status">
                          Already shared
                        </p>
                      )}
                      {isPending && !isAlreadyShared && (
                        <p className="share-ranking-modal__friend-status share-ranking-modal__friend-status--pending">
                          Pending request
                        </p>
                      )}
                    </div>
                  </div>
                  {isAlreadyShared ? (
                    <button
                      type="button"
                      className="share-ranking-modal__friend-action share-ranking-modal__friend-action--unshare"
                      onClick={() => handleUnshare(friend.id, shareRequestId)}
                      disabled={isUnsharing || unsharingFriendId !== null || shareRequestId.startsWith('temp-')}
                      aria-label={`Unshare ranking "${ranking.name}" from ${friend.name}`}
                      aria-busy={isUnsharing}
                      title={`Unshare "${ranking.name}" from ${friend.name}`}
                    >
                      {isUnsharing ? (
                        <>
                          <Spinner size="small" variant="dots" />
                          <span>Unsharing...</span>
                        </>
                      ) : (
                        <>
                          <i className="fas fa-times" aria-hidden="true" />
                          <span>Unshare</span>
                        </>
                      )}
                    </button>
                  ) : isPending ? (
                    <button
                      type="button"
                      className="share-ranking-modal__friend-action share-ranking-modal__friend-action--cancel"
                      onClick={() => handleCancelPending(friend.id, pendingShareRequestId || `temp-pending-${friend.id}`)}
                      disabled={cancelingRequestId !== null}
                      aria-label={`Cancel pending share request for ${friend.name}`}
                      aria-busy={cancelingRequestId === pendingShareRequestId || cancelingRequestId === `temp-pending-${friend.id}`}
                      title={`Cancel pending share request for ${friend.name}`}
                    >
                      {(cancelingRequestId === pendingShareRequestId || cancelingRequestId === `temp-pending-${friend.id}`) ? (
                        <>
                          <Spinner size="small" variant="dots" />
                          <span>Canceling...</span>
                        </>
                      ) : (
                        <>
                          <i className="fas fa-times" aria-hidden="true" />
                          <span>Cancel</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="share-ranking-modal__friend-action"
                      onClick={() => handleShare(friend.id)}
                      disabled={isSharing || sharingFriendId !== null}
                      aria-label={
                        isSharing
                          ? `Sharing with ${friend.name}...`
                          : `Share ranking "${ranking.name}" with ${friend.name}`
                      }
                      aria-busy={isSharing}
                      title={`Share "${ranking.name}" with ${friend.name}`}
                    >
                      {isSharing ? (
                        <>
                          <Spinner size="small" variant="dots" />
                          <span>Sharing...</span>
                        </>
                      ) : (
                        <>
                          <i className="fas fa-share" aria-hidden="true" />
                          <span>Share</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </BaseModal>
  );
}

