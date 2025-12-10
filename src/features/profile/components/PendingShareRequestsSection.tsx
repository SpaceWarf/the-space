import { useContext, useEffect, useMemo, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import type { ShareRequest } from "../../../state/share-request";
import type { User } from "../../../state/user";
import { ErrorHandler } from "../../../utils/errorHandler";
import "../styles/pending-share-requests-section.scss";

/**
 * Pending share requests section component
 * Displays pending share requests sent by the current user
 */
export function PendingShareRequestsSection() {
  const {
    userData,
    allUsers,
    shareRequests,
    shareRequestsLoaded,
  } = useContext(DataContext);
  const [error, setError] = useState<string | null>(null);
  const [cancelingRequestId, setCancelingRequestId] = useState<string | null>(null);
  const [itemNames, setItemNames] = useState<Map<string, { name: string; type: "collection" | "ranking" }>>(new Map());

  /**
   * Gets pending share requests sent by the current user
   */
  const pendingShareRequests = useMemo(() => {
    if (!userData) {
      return [];
    }
    return shareRequests.filter(
      (req) =>
        req.status === "pending" &&
        req.fromUserId === userData.id &&
        !req.deleted
    );
  }, [shareRequests, userData]);

  /**
   * Loads item names (list or ranking) for share requests
   */
  useEffect(() => {
    const loadItemNames = async () => {
      if (pendingShareRequests.length === 0) {
        setItemNames(new Map());
        return;
      }

      const namesMap = new Map<string, { name: string; type: "collection" | "ranking" }>();

      for (const request of pendingShareRequests) {
        try {
          if (request.listId) {
            const list = await FirestoreService.getList(request.listId);
            if (list) {
              namesMap.set(request.id, { name: list.name, type: "collection" });
            }
          } else if (request.rankingId) {
            const ranking = await FirestoreService.getRanking(request.rankingId);
            if (ranking) {
              namesMap.set(request.id, { name: ranking.name, type: "ranking" });
            }
          }
        } catch (err) {
          ErrorHandler.handle(err, "Load Item Name");
          namesMap.set(request.id, { name: "Unknown", type: request.listId ? "collection" : "ranking" });
        }
      }

      setItemNames(namesMap);
    };

    loadItemNames();
  }, [pendingShareRequests]);

  /**
   * Gets the recipient user for a share request
   */
  const getRecipientUser = (request: ShareRequest): User | null => {
    return allUsers.find((u) => u.id === request.toUserId) || null;
  };

  /**
   * Handles canceling a pending share request
   */
  const handleCancelRequest = async (request: ShareRequest) => {
    if (!userData || cancelingRequestId) {
      return;
    }

    try {
      setCancelingRequestId(request.id);
      setError(null);
      await FirestoreService.denyShareRequest(request.id);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to cancel share request";
      setError(errorMessage);
      ErrorHandler.handle(err, "Cancel Share Request");
    } finally {
      setCancelingRequestId(null);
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
      <div className="pending-share-requests-section">
        <div className="pending-share-requests-section__card">
          <h2 className="pending-share-requests-section__title">Pending Share Requests</h2>
          <Spinner size="medium" text="Loading..." centered />
        </div>
      </div>
    );
  }

  return (
    <div className="pending-share-requests-section">
      <div className="pending-share-requests-section__card">
        <h2 className="pending-share-requests-section__title">Pending Share Requests</h2>

        {error && (
          <div className="pending-share-requests-section__error" role="alert">
            <span className="pending-share-requests-section__error-icon">⚠</span>
            <span className="pending-share-requests-section__error-text">{error}</span>
          </div>
        )}

        {pendingShareRequests.length === 0 ? (
          <div className="pending-share-requests-section__empty">
            <i className="fas fa-share pending-share-requests-section__empty-icon" />
            <p className="pending-share-requests-section__empty-text">No pending share requests</p>
            <p className="pending-share-requests-section__empty-description">
              Share requests you send will appear here
            </p>
          </div>
        ) : (
          <div className="pending-share-requests-section__list">
            {pendingShareRequests.map((request) => {
              const recipient = getRecipientUser(request);
              const itemInfo = itemNames.get(request.id);
              const isCanceling = cancelingRequestId === request.id;

              return (
                <div
                  key={request.id}
                  className="pending-share-requests-section__item"
                >
                  <div className="pending-share-requests-section__item-content">
                    <div className="pending-share-requests-section__item-avatar">
                      {getUserInitials(recipient)}
                    </div>
                    <div className="pending-share-requests-section__item-info">
                      <p className="pending-share-requests-section__item-name">
                        {recipient?.name || "Unknown User"}
                      </p>
                      <p className="pending-share-requests-section__item-details">
                        {itemInfo ? (
                          <>
                            <span className="pending-share-requests-section__item-type">
                              {itemInfo.type === "collection" ? "Collection" : "Ranking"}:
                            </span>{" "}
                            <span className="pending-share-requests-section__item-name-value">
                              {itemInfo.name}
                            </span>
                          </>
                        ) : (
                          <span className="pending-share-requests-section__item-loading">
                            Loading...
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="pending-share-requests-section__cancel btn-secondary"
                    onClick={() => handleCancelRequest(request)}
                    disabled={isCanceling}
                    title="Cancel share request"
                  >
                    {isCanceling ? (
                      <Spinner size="small" variant="dots" />
                    ) : (
                      <>
                        <i className="fas fa-times" />
                        <span>Cancel</span>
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

