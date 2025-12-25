import { useContext, useMemo, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import type { ShareRequest } from "../../../state/share-request";
import type { User } from "../../../state/user";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/active-shares-section.scss";

/**
 * Active shares section component
 * Displays all active (accepted) share requests sent by the current user
 */
export function ActiveSharesSection() {
  const {
    userData,
    allUsers,
    shareRequests,
    shareRequestsLoaded,
    lists,
    rankings,
  } = useContext(DataContext);
  const [error, setError] = useState<string | null>(null);
  const [removingShareId, setRemovingShareId] = useState<string | null>(null);

  /**
   * Gets active (accepted) share requests sent by the current user
   */
  const activeShares = useMemo(() => {
    if (!userData) {
      return [];
    }
    return shareRequests.filter(
      (req) =>
        req.status === "accepted" &&
        req.fromUserId === userData.id &&
        !req.deleted
    );
  }, [shareRequests, userData]);

  /**
   * Gets item names (list or ranking) for share requests from pre-loaded data
   */
  const itemNames = useMemo(() => {
    const namesMap = new Map<
      string,
      { name: string; type: "collection" | "ranking" }
    >();

    for (const share of activeShares) {
      if (share.listId) {
        const list = lists.find((l) => l.id === share.listId);
        if (list) {
          namesMap.set(share.id, {
            name: list.name,
            type: "collection",
          });
        } else {
          namesMap.set(share.id, {
            name: "Unknown",
            type: "collection",
          });
        }
      } else if (share.rankingId) {
        const ranking = rankings.find((r) => r.id === share.rankingId);
        if (ranking) {
          namesMap.set(share.id, { name: ranking.name, type: "ranking" });
        } else {
          namesMap.set(share.id, { name: "Unknown", type: "ranking" });
        }
      }
    }

    return namesMap;
  }, [activeShares, lists, rankings]);

  /**
   * Gets the recipient user for a share request
   */
  const getRecipientUser = (share: ShareRequest): User | null => {
    return allUsers.find((u) => u.id === share.toUserId) || null;
  };

  /**
   * Handles removing an active share
   */
  const handleRemoveShare = async (share: ShareRequest) => {
    if (!userData || removingShareId) {
      return;
    }

    try {
      setRemovingShareId(share.id);
      setError(null);
      await FirestoreService.denyShareRequest(share.id);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to remove share";
      setError(errorMessage);
      ErrorHandler.handle(err, "Remove Share");
    } finally {
      setRemovingShareId(null);
    }
  };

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

  const loading = !shareRequestsLoaded;

  if (loading) {
    return (
      <div className="active-shares-section">
        <div className="active-shares-section__card">
          <h2 className="active-shares-section__title">Active Shares</h2>
          <Spinner size="medium" text="Loading..." centered />
        </div>
      </div>
    );
  }

  return (
    <div className="active-shares-section">
      <div className="active-shares-section__card">
        <h2 className="active-shares-section__title">Active Shares</h2>

        {error && (
          <div className="active-shares-section__error" role="alert">
            <span className="active-shares-section__error-icon">⚠</span>
            <span className="active-shares-section__error-text">{error}</span>
          </div>
        )}

        {activeShares.length === 0 ? (
          <div className="active-shares-section__empty">
            <i className="fas fa-share active-shares-section__empty-icon" />
            <p className="active-shares-section__empty-text">
              No active shares
            </p>
            <p className="active-shares-section__empty-description">
              Collections and rankings you share with others will appear here
            </p>
          </div>
        ) : (
          <div className="active-shares-section__list">
            {activeShares.map((share) => {
              const recipient = getRecipientUser(share);
              const itemInfo = itemNames.get(share.id);
              const isRemoving = removingShareId === share.id;

              return (
                <div key={share.id} className="active-shares-section__item">
                  <div className="active-shares-section__item-content">
                    <div className="active-shares-section__item-avatar">
                      {getUserInitials(recipient)}
                    </div>
                    <div className="active-shares-section__item-info">
                      <p className="active-shares-section__item-name">
                        {recipient?.name || "Unknown User"}
                      </p>
                      <p className="active-shares-section__item-details">
                        {itemInfo ? (
                          <>
                            <span className="active-shares-section__item-type">
                              {itemInfo.type === "collection"
                                ? "Collection"
                                : "Ranking"}
                              :
                            </span>{" "}
                            <span className="active-shares-section__item-name-value">
                              {itemInfo.name}
                            </span>
                          </>
                        ) : (
                          <span className="active-shares-section__item-loading">
                            Loading...
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="active-shares-section__remove btn-secondary"
                    onClick={() => handleRemoveShare(share)}
                    disabled={isRemoving}
                    title="Remove share"
                  >
                    {isRemoving ? (
                      <Spinner size="small" variant="dots" />
                    ) : (
                      <>
                        <i className="fas fa-times" />
                        <span>Remove</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

