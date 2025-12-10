import { useEffect, useState } from "react";
import { FirestoreService } from "../../services/firestore";
import type { ShareRequest } from "../../state/share-request";
import type { User } from "../../state/user";
import { ErrorHandler } from "../../utils/errorHandler";
import { Spinner } from "../spinner/spinner";

type ShareRequestItemProps = {
  shareRequest: ShareRequest;
  sender: User | null;
  isProcessing: boolean;
  onAccept: (shareRequest: ShareRequest) => Promise<void>;
  onDeny: (shareRequest: ShareRequest) => Promise<void>;
  getUserInitials: (user: User | null) => string;
};

/**
 * ShareRequestItem component
 * Displays a single share request with accept/deny actions
 */
export function ShareRequestItem({
  shareRequest,
  sender,
  isProcessing,
  onAccept,
  onDeny,
  getUserInitials,
}: ShareRequestItemProps) {
  const [listName, setListName] = useState<string>("Loading...");

  /**
   * Loads list or ranking name for the share request
   */
  useEffect(() => {
    const loadName = async () => {
      if (shareRequest.listId) {
        try {
          const list = await FirestoreService.getList(shareRequest.listId);
          setListName(list?.name || "Unknown Collection");
        } catch (error) {
          ErrorHandler.handle(error, "Get List Name");
          setListName("Unknown Collection");
        }
      } else if (shareRequest.rankingId) {
        try {
          const ranking = await FirestoreService.getRanking(shareRequest.rankingId);
          setListName(ranking?.name || "Unknown Ranking");
        } catch (error) {
          ErrorHandler.handle(error, "Get Ranking Name");
          setListName("Unknown Ranking");
        }
      }
    };

    loadName();
  }, [shareRequest.listId, shareRequest.rankingId]);

  return (
    <li className="notifications-dropdown__item" role="listitem">
      <div className="notifications-dropdown__item-content">
        <div className="notifications-dropdown__sender">
          <div className="notifications-dropdown__sender-avatar">
            {getUserInitials(sender)}
          </div>
          <div className="notifications-dropdown__sender-info">
            <p className="notifications-dropdown__sender-name">
              {sender?.name || "Unknown User"}
            </p>
            <p className="notifications-dropdown__request-text">
              wants to share "{listName}" {shareRequest.rankingId ? "(Ranking)" : "(Collection)"} with you
            </p>
          </div>
        </div>
        <div className="notifications-dropdown__actions">
          <button
            type="button"
            className="notifications-dropdown__action notifications-dropdown__action--accept"
            onClick={() => onAccept(shareRequest)}
            disabled={isProcessing}
            aria-label={`Accept share request from ${sender?.name || "user"}`}
            aria-busy={isProcessing}
          >
            {isProcessing ? (
              <Spinner size="small" variant="dots" />
            ) : (
              <>
                <i className="fas fa-check" aria-hidden="true" />
                <span>Accept</span>
              </>
            )}
          </button>
          <button
            type="button"
            className="notifications-dropdown__action notifications-dropdown__action--deny"
            onClick={() => onDeny(shareRequest)}
            disabled={isProcessing}
            aria-label={`Deny share request from ${sender?.name || "user"}`}
            aria-busy={isProcessing}
          >
            {isProcessing ? (
              <Spinner size="small" variant="dots" />
            ) : (
              <>
                <i className="fas fa-times" aria-hidden="true" />
                <span>Deny</span>
              </>
            )}
          </button>
        </div>
      </div>
    </li>
  );
}

