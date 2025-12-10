import { useContext, useEffect, useState } from "react";
import { BaseModal } from "../../../components/modal";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import type { ShareRequest } from "../../../state/share-request";
import type { User } from "../../../state/user";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/unfriend-modal.scss";

type UnfriendModalProps = {
  isOpen: boolean;
  onClose: () => void;
  friend: User | null;
  currentUserId: string;
  onConfirm: () => Promise<void>;
};

/**
 * UnfriendModal component
 * Confirmation modal for removing a friend, showing shared collections count
 */
export function UnfriendModal({
  isOpen,
  onClose,
  friend,
  currentUserId,
  onConfirm,
}: UnfriendModalProps) {
  const { shareRequests } = useContext(DataContext);
  const [sharedItems, setSharedItems] = useState<Array<{
    shareRequest: ShareRequest;
    listName: string;
    direction: "you-to-them" | "them-to-you";
  }>>([]);
  const [isLoadingItems, setIsLoadingItems] = useState(false);
  const [isUnfriending, setIsUnfriending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Loads all shared collections (accepted and pending) with this friend
   * Includes both directions: you-to-them and them-to-you
   */
  useEffect(() => {
    if (isOpen && friend && currentUserId) {
      const loadSharedItems = async () => {
        try {
          setIsLoadingItems(true);
          setError(null);
          
          // Get all share requests (accepted and pending) where current user is owner and friend is recipient
          const sharedByYou = shareRequests.filter(
            (req) =>
              (req.status === "accepted" || req.status === "pending") &&
              req.fromUserId === currentUserId &&
              req.toUserId === friend.id &&
              !req.deleted &&
              (req.listId || req.rankingId)
          );
          
          // Get all share requests (accepted and pending) where friend is owner and current user is recipient
          const sharedByFriend = shareRequests.filter(
            (req) =>
              (req.status === "accepted" || req.status === "pending") &&
              req.fromUserId === friend.id &&
              req.toUserId === currentUserId &&
              !req.deleted &&
              (req.listId || req.rankingId)
          );
          
          // Fetch list names for all share requests
          const items: Array<{
            shareRequest: ShareRequest;
            listName: string;
            direction: "you-to-them" | "them-to-you";
          }> = [];
          
          // Load names for collections/rankings shared by you
          for (const req of sharedByYou) {
            if (req.listId) {
              try {
                const list = await FirestoreService.getList(req.listId);
                items.push({
                  shareRequest: req,
                  listName: list?.name || "Unknown Collection",
                  direction: "you-to-them",
                });
              } catch (err) {
                ErrorHandler.handle(err, "Get List Name");
                items.push({
                  shareRequest: req,
                  listName: "Unknown Collection",
                  direction: "you-to-them",
                });
              }
            } else if (req.rankingId) {
              try {
                const ranking = await FirestoreService.getRanking(req.rankingId);
                items.push({
                  shareRequest: req,
                  listName: ranking?.name || "Unknown Ranking",
                  direction: "you-to-them",
                });
              } catch (err) {
                ErrorHandler.handle(err, "Get Ranking Name");
                items.push({
                  shareRequest: req,
                  listName: "Unknown Ranking",
                  direction: "you-to-them",
                });
              }
            }
          }
          
          // Load names for collections/rankings shared by friend
          for (const req of sharedByFriend) {
            if (req.listId) {
              try {
                const list = await FirestoreService.getList(req.listId);
                items.push({
                  shareRequest: req,
                  listName: list?.name || "Unknown Collection",
                  direction: "them-to-you",
                });
              } catch (err) {
                ErrorHandler.handle(err, "Get List Name");
                items.push({
                  shareRequest: req,
                  listName: "Unknown Collection",
                  direction: "them-to-you",
                });
              }
            } else if (req.rankingId) {
              try {
                const ranking = await FirestoreService.getRanking(req.rankingId);
                items.push({
                  shareRequest: req,
                  listName: ranking?.name || "Unknown Ranking",
                  direction: "them-to-you",
                });
              } catch (err) {
                ErrorHandler.handle(err, "Get Ranking Name");
                items.push({
                  shareRequest: req,
                  listName: "Unknown Ranking",
                  direction: "them-to-you",
                });
              }
            }
          }
          
          setSharedItems(items);
        } catch (err) {
          const errorMessage = ErrorHandler.handle(err, "Load Shared Collections");
          setError(errorMessage);
          setSharedItems([]);
        } finally {
          setIsLoadingItems(false);
        }
      };

      loadSharedItems();
    } else {
      setSharedItems([]);
      setError(null);
    }
  }, [isOpen, friend, currentUserId, shareRequests]);

  /**
   * Handles confirming the unfriend action
   * Unshares all accepted collections and denies all pending requests before removing friendship
   */
  const handleConfirm = async () => {
    try {
      setIsUnfriending(true);
      setError(null);
      
      // Unshare/deny all shared collections before removing friendship
      for (const item of sharedItems) {
        const { shareRequest } = item;
        
        if (shareRequest.status === "accepted" && (shareRequest.listId || shareRequest.rankingId)) {
          // Unshare accepted collections or rankings
          try {
            await FirestoreService.unshareCollection(
              shareRequest.listId,
              shareRequest.rankingId,
              shareRequest.fromUserId,
              shareRequest.toUserId
            );
          } catch (err) {
            // Log error but continue with other items
            const itemType = shareRequest.listId ? "Collection" : "Ranking";
            const itemId = shareRequest.listId || shareRequest.rankingId;
            ErrorHandler.handle(err, `Unshare ${itemType} ${itemId}`);
          }
        } else if (shareRequest.status === "pending") {
          // Deny pending requests
          try {
            await FirestoreService.denyShareRequest(shareRequest.id);
          } catch (err) {
            // Log error but continue with other items
            ErrorHandler.handle(err, `Deny Share Request ${shareRequest.id}`);
          }
        }
      }
      
      // Now remove the friendship
      await onConfirm();
      onClose();
    } catch (err) {
      const errorMessage = ErrorHandler.handle(err, "Remove Friend");
      setError(errorMessage);
    } finally {
      setIsUnfriending(false);
    }
  };

  /**
   * Handles closing the modal
   */
  const handleClose = () => {
    if (!isUnfriending) {
      setError(null);
      onClose();
    }
  };

  if (!friend) {
    return null;
  }

  const footer = (
    <>
      <button
        type="button"
        className="unfriend-modal__button unfriend-modal__button--secondary"
        onClick={handleClose}
        disabled={isUnfriending}
        aria-label="Cancel"
      >
        Cancel
      </button>
      <button
        type="button"
        className="unfriend-modal__button unfriend-modal__button--danger"
        onClick={handleConfirm}
        disabled={isUnfriending || isLoadingItems}
        aria-label="Remove friend"
      >
        {isUnfriending ? (
          <>
            <Spinner size="small" variant="dots" />
            <span>Removing...</span>
          </>
        ) : (
          "Remove Friend"
        )}
      </button>
    </>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title="Remove Friend"
      footer={footer}
      className="unfriend-modal"
    >
      <div className="unfriend-modal__content">
        {error && (
          <div className="unfriend-modal__error" role="alert">
            {error}
          </div>
        )}

        <div className="unfriend-modal__message">
          <p>
            Are you sure you want to remove <strong>{friend.name}</strong> as a friend?
          </p>
          
          {isLoadingItems ? (
            <div className="unfriend-modal__loading">
              <Spinner size="small" variant="dots" />
              <span>Loading shared collections...</span>
            </div>
          ) : (
            <div className="unfriend-modal__shared-info">
              {sharedItems.length > 0 ? (
                <div className="unfriend-modal__shared-list">
                  <p className="unfriend-modal__shared-warning">
                    <i className="fas fa-exclamation-triangle" aria-hidden="true" />
                    The following collections will be unshared when you remove this friend:
                  </p>
                  <ul className="unfriend-modal__shared-items" role="list">
                    {sharedItems.map((item) => {
                      const isPending = item.shareRequest.status === "pending";
                      const isYouToThem = item.direction === "you-to-them";
                      return (
                        <li key={item.shareRequest.id} className="unfriend-modal__shared-item">
                          <div className="unfriend-modal__shared-item-content">
                            <span className="unfriend-modal__shared-item-name">
                              {item.listName}
                            </span>
                            <div className="unfriend-modal__shared-item-badges">
                              {isPending && (
                                <span className="unfriend-modal__shared-item-badge unfriend-modal__shared-item-badge--pending">
                                  Pending
                                </span>
                              )}
                              <span className="unfriend-modal__shared-item-badge">
                                {isYouToThem ? "You → Them" : "Them → You"}
                              </span>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : (
                <p className="unfriend-modal__shared-count unfriend-modal__shared-count--none">
                  No collections have been shared between you and {friend.name}.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </BaseModal>
  );
}

