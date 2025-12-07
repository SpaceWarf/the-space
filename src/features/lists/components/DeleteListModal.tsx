import { useState } from "react";
import "../styles/delete-list-modal.scss";

type DeleteListModalProps = {
  isOpen: boolean;
  listName: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
};

/**
 * DeleteListModal component
 * Confirmation modal for deleting a list
 */
export function DeleteListModal({
  isOpen,
  listName,
  onClose,
  onDelete,
  isDeleting = false,
}: DeleteListModalProps) {
  const [selectedOption, setSelectedOption] = useState<"delete">("delete");

  if (!isOpen) {
    return null;
  }

  const handleConfirm = async () => {
    await onDelete();
  };

  return (
    <div className="delete-list-modal" onClick={onClose}>
      <div
        className="delete-list-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="delete-list-modal__header">
          <h2 className="delete-list-modal__title">Delete Collection</h2>
          <button
            type="button"
            className="delete-list-modal__close"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <div className="delete-list-modal__body">
          <p className="delete-list-modal__message">
            Are you sure you want to delete <strong>{listName}</strong>? This
            action cannot be undone.
          </p>

          <div className="delete-list-modal__options">
            <label className="delete-list-modal__option">
              <input
                type="radio"
                name="deleteOption"
                value="delete"
                checked={selectedOption === "delete"}
                onChange={() => setSelectedOption("delete")}
                disabled={isDeleting}
              />
              <span>Delete collection</span>
            </label>
          </div>
        </div>

        <div className="delete-list-modal__actions">
          <button
            type="button"
            className="delete-list-modal__button delete-list-modal__button--secondary"
            onClick={onClose}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className="delete-list-modal__button delete-list-modal__button--danger"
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

