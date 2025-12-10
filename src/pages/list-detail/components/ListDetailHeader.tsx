import { useNavigate } from "react-router";
import { UI_CONSTANTS } from "../../../constants/ui";
import type { List } from "../../../state/list";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";

type ListDetailHeaderProps = {
  list: List;
  linkedRanking: Ranking | null;
  onEdit?: () => void;
  onAddItem?: () => void;
  onDelete?: () => void;
  onShare?: () => void;
  onRemoveShared?: () => void;
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * ListDetailHeader component
 * Displays the list title, back button, and action buttons
 */
export function ListDetailHeader({
  list,
  linkedRanking,
  onEdit,
  onAddItem,
  onDelete,
  onShare,
  onRemoveShared,
  isShared = false,
  sharedBy = null,
  shareCount = 0,
}: ListDetailHeaderProps) {
  const navigate = useNavigate();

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

  const isOwned = !isShared;

  return (
    <div className="list-detail__header">
      <div className="list-detail__header-left">
        <button
          type="button"
          className="list-detail__back-button"
          onClick={() => navigate("/collections")}
          aria-label="Back to collections"
          title="Back to collections"
        >
          <i className="fas fa-arrow-left" aria-hidden="true" />
        </button>
        <h1 className="list-detail__title">
          {list.name}
          {isShared && sharedBy && (
            <div
              className="list-detail__shared-badge"
              title={`Shared by ${sharedBy.name}`}
            >
              {getUserInitials(sharedBy)}
            </div>
          )}
          {isOwned && onEdit && (
            <button
              type="button"
              className="list-detail__edit-button"
              onClick={onEdit}
              aria-label="Edit collection name"
              title="Edit collection name"
            >
              <i className="fas fa-pen" aria-hidden="true" />
            </button>
          )}
        </h1>
      </div>
      <div className="list-detail__header-actions">
        {isOwned && onAddItem && (
          <>
            <button
              type="button"
              className="list-detail__add-button"
              onClick={onAddItem}
              aria-label="Add item to collection"
            >
              <i className="fas fa-plus" aria-hidden="true" />
              <span>Add Item</span>
            </button>
            {onShare && (
              <button
                type="button"
                className="list-detail__share-button"
                onClick={onShare}
                aria-label="Share collection"
              >
                <i className="fas fa-share" aria-hidden="true" />
                <span>Share</span>
                {shareCount > 0 && (
                  <span
                    className="list-detail__share-badge"
                    aria-label={`Shared with ${shareCount} user${
                      shareCount !== 1 ? "s" : ""
                    }`}
                  >
                    {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                      ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                      : shareCount}
                  </span>
                )}
              </button>
            )}
          </>
        )}
        {linkedRanking && !isShared && (
          <button
            type="button"
            className="list-detail__ranking-button"
            onClick={() => navigate(`/rankings/${linkedRanking.id}`)}
            aria-label="View linked ranking"
          >
            <i className="fas fa-ranking-star" aria-hidden="true" />
            <span>View Ranking</span>
          </button>
        )}
        {isOwned && onDelete && (
          <button
            type="button"
            className="list-detail__delete-button"
            onClick={onDelete}
            aria-label="Delete collection"
          >
            <i className="fas fa-trash" aria-hidden="true" />
            <span>Delete</span>
          </button>
        )}
        {isShared && onRemoveShared && (
          <button
            type="button"
            className="list-detail__remove-button"
            onClick={onRemoveShared}
            aria-label="Remove from collections"
          >
            <i className="fas fa-times" aria-hidden="true" />
            <span>Remove</span>
          </button>
        )}
      </div>
    </div>
  );
}
