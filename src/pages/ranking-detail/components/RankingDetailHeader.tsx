import { useNavigate } from "react-router";
import type { Ranking } from "../../../state/ranking";

type RankingDetailHeaderProps = {
  ranking: Ranking;
  onEdit: () => void;
  onAddItem: () => void;
  onDelete: () => void;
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
}: RankingDetailHeaderProps) {
  const navigate = useNavigate();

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
          <button
            type="button"
            className="ranking-detail__edit-button"
            onClick={onEdit}
            aria-label="Edit ranking name"
            title="Edit ranking name"
          >
            <i className="fas fa-pen" aria-hidden="true" />
          </button>
        </h1>
      </div>
      <div className="ranking-detail__header-actions">
        <button
          type="button"
          className="ranking-detail__add-button"
          onClick={onAddItem}
          aria-label="Add item to ranking"
        >
          <i className="fas fa-plus" aria-hidden="true" />
          <span>Add Item</span>
        </button>
        {ranking.listId && (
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
        <button
          type="button"
          className="ranking-detail__delete-button"
          onClick={onDelete}
          aria-label="Delete ranking"
        >
          <i className="fas fa-trash" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}

