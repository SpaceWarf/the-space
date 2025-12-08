import "../styles/delete-ranking-modal.scss";

type DeleteRankingModalProps = {
  isOpen: boolean;
  rankingName: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
};

/**
 * DeleteRankingModal component
 * Confirmation modal for deleting a ranking
 */
export function DeleteRankingModal({
  isOpen,
  rankingName,
  onClose,
  onDelete,
  isDeleting = false,
}: DeleteRankingModalProps) {
  if (!isOpen) {
    return null;
  }

  const handleConfirm = async () => {
    await onDelete();
  };

  return (
    <div className="delete-ranking-modal" onClick={onClose}>
      <div
        className="delete-ranking-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="delete-ranking-modal__header">
          <h2 className="delete-ranking-modal__title">Delete Ranking</h2>
          <button
            type="button"
            className="delete-ranking-modal__close"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <div className="delete-ranking-modal__body">
          <p className="delete-ranking-modal__message">
            Are you sure you want to delete <strong>{rankingName}</strong>? This
            action cannot be undone.
          </p>
        </div>

        <div className="delete-ranking-modal__actions">
          <button
            type="button"
            className="delete-ranking-modal__button delete-ranking-modal__button--secondary"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="delete-ranking-modal__button delete-ranking-modal__button--danger"
            onClick={handleConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

