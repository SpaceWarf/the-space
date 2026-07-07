import { useContext, useEffect, useMemo, useState } from "react";
import { BaseModal } from "../modal";
import { Spinner } from "../spinner/spinner";
import { FRIEND_REQUEST_STATUS } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import type { FriendRequest } from "../../state/friend-request";
import type { ShareRequest } from "../../state/share-request";
import type { User } from "../../state/user";
import { ErrorHandler } from "../../utils/errorHandler";
import { getUserInitials } from "../../utils/userInitials";
import "./share-entity-modal.scss";

type ShareEntityModalProps = {
  isOpen: boolean;
  onClose: () => void;
  /** Display name of the entity being shared */
  entityName: string;
  /** Lowercase entity label, e.g. "collection" or "ranking" */
  entityLabel: string;
  /** Whether a share request refers to this entity */
  matchesEntity: (request: ShareRequest) => boolean;
  /** Creates a share request from the current user to a friend */
  createShareRequest: (fromUserId: string, toUserId: string) => Promise<void>;
  /** Unshares this entity from a friend */
  unshare: (fromUserId: string, toUserId: string) => Promise<void>;
};

/**
 * ShareEntityModal component
 * Entity-agnostic modal for sharing a collection or ranking with friends.
 * Handles optimistic share/unshare/cancel flows; entity-specific persistence
 * is injected via {@link ShareEntityModalProps.createShareRequest},
 * {@link ShareEntityModalProps.unshare}, and
 * {@link ShareEntityModalProps.matchesEntity}.
 */
export function ShareEntityModal({
  isOpen,
  onClose,
  entityName,
  entityLabel,
  matchesEntity,
  createShareRequest,
  unshare,
}: ShareEntityModalProps) {
  const { userData, allUsers, friendRequests, shareRequests } =
    useContext(DataContext);
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [sharingFriendId, setSharingFriendId] = useState<string | null>(null);
  const [unsharingFriendId, setUnsharingFriendId] = useState<string | null>(
    null
  );
  const [cancelingRequestId, setCancelingRequestId] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [recentlySharedFriendIds, setRecentlySharedFriendIds] = useState<
    Set<string>
  >(new Set());
  const [recentlyUnsharedFriendIds, setRecentlyUnsharedFriendIds] = useState<
    Set<string>
  >(new Set());

  const entityTitle =
    entityLabel.charAt(0).toUpperCase() + entityLabel.slice(1);

  /**
   * Share requests for this entity where the current user is the owner.
   */
  const shareRequestsForThisEntity = useMemo(() => {
    if (!userData) {
      return [];
    }
    return shareRequests.filter(
      (req) =>
        matchesEntity(req) &&
        req.fromUserId === userData.id &&
        (req.status === "pending" || req.status === "accepted") &&
        !req.deleted
    );
  }, [shareRequests, userData, matchesEntity]);

  /**
   * Resets transient state when the modal opens/closes.
   */
  useEffect(() => {
    if (isOpen) {
      setSearchQuery("");
      setError(null);
      setSharingFriendId(null);
      setUnsharingFriendId(null);
    } else {
      setRecentlySharedFriendIds(new Set());
      setRecentlyUnsharedFriendIds(new Set());
    }
  }, [isOpen]);

  /**
   * Accepted friendships involving the current user.
   */
  const friendships = useMemo(() => {
    if (!userData) {
      return [];
    }
    return friendRequests.filter(
      (req) =>
        req.status === FRIEND_REQUEST_STATUS.ACCEPTED &&
        (req.fromUserId === userData.id || req.toUserId === userData.id)
    );
  }, [friendRequests, userData]);

  /**
   * Friend user objects resolved from friendships.
   */
  const friends = useMemo(() => {
    if (!userData) {
      return [];
    }
    return friendships
      .map((friendship: FriendRequest) => {
        const friendId =
          friendship.fromUserId === userData.id
            ? friendship.toUserId
            : friendship.fromUserId;
        return allUsers.find((u) => u.id === friendId);
      })
      .filter((user): user is User => user !== undefined);
  }, [friendships, allUsers, userData]);

  /**
   * Map of friendId -> shareRequestId for accepted shares (with optimistic updates).
   */
  const sharedFriendsMap = useMemo(() => {
    const map = new Map<string, string>();

    const pendingFriendIds = new Set<string>();
    shareRequestsForThisEntity
      .filter((req) => req.status === "pending")
      .forEach((req) => {
        pendingFriendIds.add(req.toUserId);
      });
    recentlySharedFriendIds.forEach((friendId) => {
      pendingFriendIds.add(friendId);
    });

    shareRequestsForThisEntity
      .filter((req) => req.status === "accepted")
      .forEach((req) => {
        if (
          !recentlyUnsharedFriendIds.has(req.toUserId) &&
          !pendingFriendIds.has(req.toUserId)
        ) {
          map.set(req.toUserId, req.id);
        }
      });

    recentlySharedFriendIds.forEach((friendId) => {
      if (
        !map.has(friendId) &&
        !recentlyUnsharedFriendIds.has(friendId) &&
        !pendingFriendIds.has(friendId)
      ) {
        const shareRequest = shareRequestsForThisEntity.find(
          (req) => req.toUserId === friendId && req.status === "accepted"
        );
        if (shareRequest) {
          map.set(friendId, shareRequest.id);
        }
      }
    });

    return map;
  }, [
    shareRequestsForThisEntity,
    recentlySharedFriendIds,
    recentlyUnsharedFriendIds,
  ]);

  /**
   * Map of friendId -> shareRequestId for pending shares (with optimistic updates).
   */
  const pendingShareRequestsMap = useMemo(() => {
    const map = new Map<string, string>();

    shareRequestsForThisEntity
      .filter((req) => req.status === "pending")
      .forEach((req) => {
        if (!recentlyUnsharedFriendIds.has(req.toUserId)) {
          map.set(req.toUserId, req.id);
        }
      });

    recentlySharedFriendIds.forEach((friendId) => {
      if (!map.has(friendId) && !recentlyUnsharedFriendIds.has(friendId)) {
        map.set(friendId, `temp-pending-${friendId}`);
      }
    });

    return map;
  }, [
    shareRequestsForThisEntity,
    recentlySharedFriendIds,
    recentlyUnsharedFriendIds,
  ]);

  /**
   * Friends filtered by the search query.
   */
  const filteredFriends = useMemo(() => {
    if (!searchQuery.trim()) {
      return friends;
    }
    const query = searchQuery.toLowerCase().trim();
    return friends.filter((friend) =>
      friend.name.toLowerCase().includes(query)
    );
  }, [friends, searchQuery]);

  /**
   * Shares this entity with a friend (optimistic).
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
      await createShareRequest(userData.id, friendId);
      setRecentlySharedFriendIds((prev) => new Set([...prev, friendId]));
      toast(`Share request sent to ${friendName}`, "success");
    } catch (err) {
      const errorMessage = ErrorHandler.handle(err, `Share ${entityTitle}`);
      setError(errorMessage);
      toast(errorMessage, "error");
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
   * Unshares this entity from a friend (optimistic).
   */
  const handleUnshare = async (friendId: string, shareRequestId: string) => {
    if (
      !userData ||
      unsharingFriendId ||
      !shareRequestId ||
      shareRequestId.startsWith("temp-")
    ) {
      return;
    }
    const friend = allUsers.find((u) => u.id === friendId);
    const friendName = friend?.name || "friend";

    try {
      setUnsharingFriendId(friendId);
      setError(null);
      setRecentlyUnsharedFriendIds((prev) => new Set([...prev, friendId]));
      setRecentlySharedFriendIds((prev) => {
        const next = new Set(prev);
        next.delete(friendId);
        return next;
      });
      await unshare(userData.id, friendId);
      toast(`${entityTitle} unshared from ${friendName}`, "success");
    } catch (err) {
      const errorMessage = ErrorHandler.handle(err, `Unshare ${entityTitle}`);
      setError(errorMessage);
      toast(errorMessage, "error");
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
   * Cancels a pending share request.
   */
  const handleCancelPending = async (
    friendId: string,
    shareRequestId: string
  ) => {
    if (!userData || cancelingRequestId) {
      return;
    }
    const friend = allUsers.find((u) => u.id === friendId);
    const friendName = friend?.name || "friend";

    try {
      setCancelingRequestId(shareRequestId);
      setError(null);

      if (shareRequestId.startsWith("temp-")) {
        setRecentlySharedFriendIds((prev) => {
          const next = new Set(prev);
          next.delete(friendId);
          return next;
        });
        toast(`Share request canceled for ${friendName}`, "success");
        return;
      }

      await FirestoreService.denyShareRequest(shareRequestId);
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
   * Closes the modal when no operation is in progress.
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
      className="share-entity-modal__button share-entity-modal__button--primary"
      onClick={handleClose}
      disabled={sharingFriendId !== null || unsharingFriendId !== null}
    >
      Close
    </button>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Share "${entityName}"`}
      footer={footer}
      className="share-entity-modal"
    >
      <div className="share-entity-modal__content">
        {error && (
          <div className="share-entity-modal__error" role="alert">
            {error}
          </div>
        )}

        <div className="share-entity-modal__search-wrapper">
          <i
            className="fas fa-search share-entity-modal__search-icon"
            aria-hidden="true"
          />
          <input
            type="text"
            className="share-entity-modal__search-input"
            placeholder="Search friends..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search friends"
            aria-describedby="share-modal-search-description"
            autoFocus
          />
          <span id="share-modal-search-description" className="sr-only">
            Search your friends to share this {entityLabel} with
          </span>
          {searchQuery && (
            <button
              type="button"
              className="share-entity-modal__search-clear"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
            >
              <i className="fas fa-times" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="share-entity-modal__friends">
          {filteredFriends.length === 0 ? (
            <div className="share-entity-modal__empty">
              {searchQuery
                ? "No friends match your search"
                : "No friends to share with"}
            </div>
          ) : (
            filteredFriends.map((friend) => {
              const shareRequestId = sharedFriendsMap.get(friend.id);
              const pendingShareRequestId = pendingShareRequestsMap.get(
                friend.id
              );
              const isAlreadyShared = shareRequestId !== undefined;
              const isPending =
                pendingShareRequestId !== undefined ||
                recentlySharedFriendIds.has(friend.id);
              const isSharing = sharingFriendId === friend.id;
              const isUnsharing = unsharingFriendId === friend.id;

              return (
                <div
                  key={friend.id}
                  className={`share-entity-modal__friend ${
                    isAlreadyShared
                      ? "share-entity-modal__friend--shared"
                      : isPending
                      ? "share-entity-modal__friend--pending"
                      : ""
                  }`}
                >
                  <div className="share-entity-modal__friend-info">
                    <div className="share-entity-modal__friend-avatar">
                      {getUserInitials(friend)}
                    </div>
                    <div className="share-entity-modal__friend-details">
                      <p className="share-entity-modal__friend-name">
                        {friend.name}
                      </p>
                      {isAlreadyShared && (
                        <p className="share-entity-modal__friend-status">
                          Already shared
                        </p>
                      )}
                      {isPending && !isAlreadyShared && (
                        <p className="share-entity-modal__friend-status share-entity-modal__friend-status--pending">
                          Pending request
                        </p>
                      )}
                    </div>
                  </div>
                  {isAlreadyShared ? (
                    <button
                      type="button"
                      className="share-entity-modal__friend-action share-entity-modal__friend-action--unshare"
                      onClick={() => handleUnshare(friend.id, shareRequestId)}
                      disabled={
                        isUnsharing ||
                        unsharingFriendId !== null ||
                        shareRequestId.startsWith("temp-")
                      }
                      aria-label={`Unshare ${entityLabel} "${entityName}" from ${friend.name}`}
                      aria-busy={isUnsharing}
                      title={`Unshare "${entityName}" from ${friend.name}`}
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
                      className="share-entity-modal__friend-action share-entity-modal__friend-action--cancel"
                      onClick={() =>
                        handleCancelPending(
                          friend.id,
                          pendingShareRequestId || `temp-pending-${friend.id}`
                        )
                      }
                      disabled={cancelingRequestId !== null}
                      aria-label={`Cancel pending share request for ${friend.name}`}
                      aria-busy={
                        cancelingRequestId === pendingShareRequestId ||
                        cancelingRequestId === `temp-pending-${friend.id}`
                      }
                      title={`Cancel pending share request for ${friend.name}`}
                    >
                      {cancelingRequestId === pendingShareRequestId ||
                      cancelingRequestId === `temp-pending-${friend.id}` ? (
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
                      className="share-entity-modal__friend-action"
                      onClick={() => handleShare(friend.id)}
                      disabled={isSharing || sharingFriendId !== null}
                      aria-label={
                        isSharing
                          ? `Sharing with ${friend.name}...`
                          : `Share ${entityLabel} "${entityName}" with ${friend.name}`
                      }
                      aria-busy={isSharing}
                      title={`Share "${entityName}" with ${friend.name}`}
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
