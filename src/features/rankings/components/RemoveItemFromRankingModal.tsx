import "../styles/remove-item-from-ranking-modal.scss";

type RemoveItemFromRankingModalProps = {
  isOpen: boolean;
  itemTitle: string;
  onClose: () => void;
  onRemove: () => Promise<void>;
  isRemoving?: boolean;
};

/**
 * RemoveItemFromRankingModal component
 * Confirmation modal for removing an item from a ranking
 */
export function RemoveItemFromRankingModal({
  isOpen,
  itemTitle,
  onClose,
  onRemove,
  isRemoving = false,
}: RemoveItemFromRankingModalProps) {
  if (!isOpen) {
    return null;
  }

  /**
   * Handles confirmation
   */
  const handleConfirm = async () => {
    await onRemove();
  };

  return (
    <div className="remove-item-from-ranking-modal" onClick={onClose}>
      <div
        className="remove-item-from-ranking-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="remove-item-from-ranking-modal__header">
          <h2 className="remove-item-from-ranking-modal__title">
            Remove Item from Ranking
          </h2>
          <button
            type="button"
            className="remove-item-from-ranking-modal__close"
            onClick={onClose}
            disabled={isRemoving}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <div className="remove-item-from-ranking-modal__body">
          <p className="remove-item-from-ranking-modal__message">
            Are you sure you want to remove <strong>{itemTitle}</strong> from
            this ranking? This action cannot be undone.
          </p>
        </div>

        <div className="remove-item-from-ranking-modal__actions">
          <button
            type="button"
            className="remove-item-from-ranking-modal__cancel button button--secondary"
            onClick={onClose}
            disabled={isRemoving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="remove-item-from-ranking-modal__confirm button button--danger"
            onClick={handleConfirm}
            disabled={isRemoving}
          >
            {isRemoving ? "Removing..." : "Remove"}
          </button>
        </div>
      </div>
    </div>
  );
}

