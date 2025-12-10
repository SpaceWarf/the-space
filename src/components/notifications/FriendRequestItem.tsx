import type { FriendRequest } from "../../state/friend-request";
import type { User } from "../../state/user";
import { Spinner } from "../spinner/spinner";

type FriendRequestItemProps = {
  friendRequest: FriendRequest;
  sender: User | null;
  isProcessing: boolean;
  onAccept: (friendRequest: FriendRequest) => Promise<void>;
  onDeny: (friendRequest: FriendRequest) => Promise<void>;
  getUserInitials: (user: User | null) => string;
};

/**
 * FriendRequestItem component
 * Displays a single friend request with accept/deny actions
 */
export function FriendRequestItem({
  friendRequest,
  sender,
  isProcessing,
  onAccept,
  onDeny,
  getUserInitials,
}: FriendRequestItemProps) {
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
              wants to be your friend
            </p>
          </div>
        </div>
        <div className="notifications-dropdown__actions">
          <button
            type="button"
            className="notifications-dropdown__action notifications-dropdown__action--accept"
            onClick={() => onAccept(friendRequest)}
            disabled={isProcessing}
            aria-label={`Accept friend request from ${sender?.name || "user"}`}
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
            onClick={() => onDeny(friendRequest)}
            disabled={isProcessing}
            aria-label={`Deny friend request from ${sender?.name || "user"}`}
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

