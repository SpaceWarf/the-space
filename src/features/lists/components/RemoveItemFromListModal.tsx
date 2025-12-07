import "../styles/remove-item-from-list-modal.scss";

type RemoveItemFromListModalProps = {
  isOpen: boolean;
  itemTitle: string;
  onClose: () => void;
  onRemove: () => Promise<void>;
  isRemoving?: boolean;
};

/**
 * RemoveItemFromListModal component
 * Confirmation modal for removing an item from a list
 */
export function RemoveItemFromListModal({
  isOpen,
  itemTitle,
  onClose,
  onRemove,
  isRemoving = false,
}: RemoveItemFromListModalProps) {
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
    <div className="remove-item-from-list-modal" onClick={onClose}>
      <div
        className="remove-item-from-list-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="remove-item-from-list-modal__header">
          <h2 className="remove-item-from-list-modal__title">
            Remove Item from Collection
          </h2>
          <button
            type="button"
            className="remove-item-from-list-modal__close"
            onClick={onClose}
            disabled={isRemoving}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <div className="remove-item-from-list-modal__body">
          <p className="remove-item-from-list-modal__message">
            Are you sure you want to remove <strong>{itemTitle}</strong> from
            this collection? This action cannot be undone.
          </p>
        </div>

        <div className="remove-item-from-list-modal__actions">
          <button
            type="button"
            className="remove-item-from-list-modal__cancel btn-secondary"
            onClick={onClose}
            disabled={isRemoving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="remove-item-from-list-modal__confirm btn-danger"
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

