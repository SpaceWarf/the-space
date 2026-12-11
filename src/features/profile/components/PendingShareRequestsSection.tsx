import { useContext, useMemo, useState } from "react";
import { Spinner } from "../../../components/spinner/spinner";
import { UserRow, UserRowSkeleton } from "../../../components/user-row";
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
    lists,
    rankings,
  } = useContext(DataContext);
  const [error, setError] = useState<string | null>(null);
  const [cancelingRequestId, setCancelingRequestId] = useState<string | null>(null);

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
   * Gets item names (list or ranking) for share requests from pre-loaded data
   */
  const itemNames = useMemo(() => {
    const namesMap = new Map<string, { name: string; type: "collection" | "ranking" }>();

    for (const request of pendingShareRequests) {
      if (request.listId) {
        const list = lists.find((l) => l.id === request.listId);
        if (list) {
          namesMap.set(request.id, { name: list.name, type: "collection" });
        } else {
          namesMap.set(request.id, { name: "Unknown", type: "collection" });
        }
      } else if (request.rankingId) {
        const ranking = rankings.find((r) => r.id === request.rankingId);
        if (ranking) {
          namesMap.set(request.id, { name: ranking.name, type: "ranking" });
        } else {
          namesMap.set(request.id, { name: "Unknown", type: "ranking" });
        }
      }
    }

    return namesMap;
  }, [pendingShareRequests, lists, rankings]);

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
  const loading = !shareRequestsLoaded;

  if (loading) {
    return (
      <div className="pending-share-requests-section">
        <div className="pending-share-requests-section__card">
          <h2 className="pending-share-requests-section__title">Pending Share Requests</h2>
          <div className="pending-share-requests-section__list" aria-busy="true">
            <UserRowSkeleton />
            <UserRowSkeleton />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pending-share-requests-section">
      <div className="pending-share-requests-section__card">
        <h2 className="pending-share-requests-section__title">
          Pending Share Requests
          {pendingShareRequests.length > 0 && (
            <span className="count-pill">{pendingShareRequests.length}</span>
          )}
        </h2>

        {error && (
          <div className="pending-share-requests-section__error" role="alert">
            <i className="fas fa-exclamation-triangle pending-share-requests-section__error-icon" aria-hidden="true" />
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
                <UserRow
                  key={request.id}
                  user={recipient}
                  secondary={
                    itemInfo ? (
                      <span className="pending-share-requests-section__item-details">
                        <span className="pending-share-requests-section__item-type">
                          {itemInfo.type === "collection" ? "Collection" : "Ranking"}:
                        </span>{" "}
                        <span className="pending-share-requests-section__item-name-value">
                          {itemInfo.name}
                        </span>
                      </span>
                    ) : (
                      <span className="pending-share-requests-section__item-loading">
                        Loading...
                      </span>
                    )
                  }
                  actions={
                    <button
                      type="button"
                      className="pending-share-requests-section__cancel btn-danger"
                      onClick={() => handleCancelRequest(request)}
                      disabled={isCanceling}
                      title="Cancel share request"
                    >
                      {isCanceling ? (
                        <Spinner size="small" variant="dots" />
                      ) : (
                        <>
                          <i className="fas fa-times" aria-hidden="true" />
                          <span>Cancel</span>
                        </>
                      )}
                    </button>
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

