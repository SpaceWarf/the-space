import { useNavigate } from "react-router";
import type { List } from "../../../state/list";
import type { Ranking } from "../../../state/ranking";

type ListDetailHeaderProps = {
  list: List;
  linkedRanking: Ranking | null;
  onEdit: () => void;
  onAddItem: () => void;
  onDelete: () => void;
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
}: ListDetailHeaderProps) {
  const navigate = useNavigate();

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
          <button
            type="button"
            className="list-detail__edit-button"
            onClick={onEdit}
            aria-label="Edit collection name"
            title="Edit collection name"
          >
            <i className="fas fa-pen" aria-hidden="true" />
          </button>
        </h1>
      </div>
      <div className="list-detail__header-actions">
        <button
          type="button"
          className="list-detail__add-button"
          onClick={onAddItem}
          aria-label="Add item to collection"
        >
          <i className="fas fa-plus" aria-hidden="true" />
          <span>Add Item</span>
        </button>
        {linkedRanking && (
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
        <button
          type="button"
          className="list-detail__delete-button"
          onClick={onDelete}
          aria-label="Delete collection"
        >
          <i className="fas fa-trash" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    </div>
  );
}


