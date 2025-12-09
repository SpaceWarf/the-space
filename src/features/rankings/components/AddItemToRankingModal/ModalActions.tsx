type ModalActionsProps = {
  isAdding: boolean;
  isAlreadyInRanking: boolean;
  onCancel: () => void;
  onAdd: () => void;
};

/**
 * ModalActions component
 * Displays action buttons at the bottom of the modal
 */
export function ModalActions({
  isAdding,
  isAlreadyInRanking,
  onCancel,
  onAdd,
}: ModalActionsProps) {
  return (
    <div className="add-item-to-ranking-modal__actions">
      <button
        type="button"
        className="add-item-to-ranking-modal__cancel btn-secondary"
        onClick={onCancel}
        disabled={isAdding}
        aria-label="Cancel adding item"
      >
        Cancel
      </button>
      <button
        type="button"
        className="add-item-to-ranking-modal__add btn-primary"
        onClick={onAdd}
        disabled={isAdding || isAlreadyInRanking}
        aria-label="Add item to ranking"
      >
        {isAdding ? (
          <>
            <i className="fas fa-spinner fa-spin" aria-hidden="true" />
            <span>Adding...</span>
          </>
        ) : (
          <>
            <i className="fas fa-plus" aria-hidden="true" />
            <span>Add to Ranking</span>
          </>
        )}
      </button>
    </div>
  );
}

