import "../styles/delete-confirm-modal.scss";

/**
 * Delete confirmation modal props
 */
type DeleteConfirmModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Item title to display in confirmation message */
  itemTitle: string;
  /** Handler for closing the modal */
  onClose: () => void;
  /** Handler for confirming deletion */
  onConfirm: () => Promise<void>;
  /** Whether deletion is in progress */
  isDeleting?: boolean;
};

/**
 * Delete confirmation modal component
 * Displays a confirmation dialog before deleting an item
 */
export function DeleteConfirmModal({
  isOpen,
  itemTitle,
  onClose,
  onConfirm,
  isDeleting = false,
}: DeleteConfirmModalProps) {
  /**
   * Handles confirm button click
   */
  const handleConfirm = async () => {
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      console.error("Failed to delete item:", error);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="delete-confirm-modal">
      <div className="delete-confirm-modal__overlay" onClick={onClose} />
      <div className="delete-confirm-modal__content">
        <div className="delete-confirm-modal__header">
          <h3 className="delete-confirm-modal__title">Delete Item</h3>
          <button
            type="button"
            className="delete-confirm-modal__close"
            onClick={onClose}
            aria-label="Close"
            disabled={isDeleting}
          >
            <i className="fas fa-times" />
          </button>
        </div>
        <div className="delete-confirm-modal__body">
          <p className="delete-confirm-modal__message">
            Are you sure you want to delete <strong>"{itemTitle}"</strong> from
            your library? This action cannot be undone.
          </p>
        </div>
        <div className="delete-confirm-modal__actions">
          <button
            type="button"
            className="delete-confirm-modal__cancel btn-secondary"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="delete-confirm-modal__confirm btn-primary"
            onClick={handleConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <>
                <i className="fas fa-spinner fa-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <i className="fas fa-trash" />
                <span>Delete</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
