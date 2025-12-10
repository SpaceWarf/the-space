import { useNavigate } from "react-router";
import { UI_CONSTANTS } from "../../../constants/ui";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";

type RankingDetailHeaderProps = {
  ranking: Ranking;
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
 * RankingDetailHeader component
 * Displays the ranking title, back button, and action buttons
 */
export function RankingDetailHeader({
  ranking,
  onEdit,
  onAddItem,
  onDelete,
  onShare,
  onRemoveShared,
  isShared = false,
  sharedBy = null,
  shareCount = 0,
}: RankingDetailHeaderProps) {
  const navigate = useNavigate();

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

  return (
    <div className="ranking-detail__header">
      <div className="ranking-detail__header-left">
        <button
          type="button"
          className="ranking-detail__back-button"
          onClick={() => navigate("/rankings")}
          aria-label="Back to rankings"
          title="Back to rankings"
        >
          <i className="fas fa-arrow-left" aria-hidden="true" />
        </button>
        <h1 className="ranking-detail__title">
          {ranking.name}
          {isShared && sharedBy && (
            <div className="ranking-detail__shared-badge" title={`Shared by ${sharedBy.name}`}>
              {getUserInitials(sharedBy)}
            </div>
          )}
          {onEdit && (
            <button
              type="button"
              className="ranking-detail__edit-button"
              onClick={onEdit}
              aria-label="Edit ranking name"
              title="Edit ranking name"
            >
              <i className="fas fa-pen" aria-hidden="true" />
            </button>
          )}
        </h1>
      </div>
      <div className="ranking-detail__header-actions">
        {onAddItem && (
          <button
            type="button"
            className="ranking-detail__add-button"
            onClick={onAddItem}
            aria-label="Add item to ranking"
          >
            <i className="fas fa-plus" aria-hidden="true" />
            <span>Add Item</span>
          </button>
        )}
        {ranking.listId && !isShared && (
          <button
            type="button"
            className="ranking-detail__collection-button"
            onClick={() => navigate(`/collections/${ranking.listId}`)}
            aria-label="View linked collection"
          >
            <i className="fas fa-list" aria-hidden="true" />
            <span>View Collection</span>
          </button>
        )}
        {onShare && (
          <button
            type="button"
            className="ranking-detail__share-button"
            onClick={onShare}
            aria-label="Share ranking"
          >
            <i className="fas fa-share" aria-hidden="true" />
            <span>Share</span>
            {shareCount > 0 && (
              <span className="ranking-detail__share-badge" aria-label={`Shared with ${shareCount} user${shareCount !== 1 ? "s" : ""}`}>
                {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                  ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                  : shareCount}
              </span>
            )}
          </button>
        )}
        {onRemoveShared && (
          <button
            type="button"
            className="ranking-detail__remove-button"
            onClick={onRemoveShared}
            aria-label="Remove shared ranking"
          >
            <i className="fas fa-times" aria-hidden="true" />
            <span>Remove</span>
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            className="ranking-detail__delete-button"
            onClick={onDelete}
            aria-label="Delete ranking"
          >
            <i className="fas fa-trash" aria-hidden="true" />
            <span>Delete</span>
          </button>
        )}
      </div>
    </div>
  );
}

