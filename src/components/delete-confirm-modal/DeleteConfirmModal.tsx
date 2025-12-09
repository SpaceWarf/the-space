import { useEffect, useState } from "react";
import "./delete-confirm-modal.scss";

/**
 * Delete confirmation modal props
 */
type DeleteConfirmModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Item title to display in confirmation message */
  itemTitle: string;
  /** Whether the item has downloaded files */
  hasDownloadedFiles: boolean;
  /** Handler for closing the modal */
  onClose: () => void;
  /** Handler for deleting files only */
  onDeleteFiles: () => Promise<void>;
  /** Handler for deleting from library only */
  onDeleteFromLibrary: () => Promise<void>;
  /** Handler for deleting both files and library item */
  onDeleteBoth: () => Promise<void>;
  /** Whether deletion is in progress */
  isDeleting?: boolean;
};

/**
 * Delete option type
 */
type DeleteOption = "files" | "library" | "both";

/**
 * Delete confirmation modal component
 * Displays a confirmation dialog before deleting an item
 */
export function DeleteConfirmModal({
  isOpen,
  itemTitle,
  hasDownloadedFiles,
  onClose,
  onDeleteFiles,
  onDeleteFromLibrary,
  onDeleteBoth,
  isDeleting = false,
}: DeleteConfirmModalProps) {
  // Pre-select the first available option
  const getInitialOption = (): DeleteOption => {
    if (hasDownloadedFiles) {
      return "files";
    }
    return "library";
  };

  const [selectedOption, setSelectedOption] = useState<DeleteOption>(() => {
    if (hasDownloadedFiles) {
      return "files";
    }
    return "library";
  });

  /**
   * Reset to first option when modal opens
   */
  useEffect(() => {
    if (isOpen) {
      if (hasDownloadedFiles) {
        setSelectedOption("files");
      } else {
        setSelectedOption("library");
      }
    }
  }, [isOpen, hasDownloadedFiles]);

  /**
   * Resets selected option when modal closes
   */
  const handleClose = () => {
    setSelectedOption(getInitialOption());
    onClose();
  };

  /**
   * Handles option selection
   */
  const handleOptionSelect = (option: DeleteOption) => {
    if (!isDeleting) {
      setSelectedOption(option);
    }
  };

  /**
   * Handles confirm button click
   */
  const handleConfirm = async () => {
    if (isDeleting) {
      return;
    }

    try {
      switch (selectedOption) {
        case "files":
          await onDeleteFiles();
          break;
        case "library":
          await onDeleteFromLibrary();
          break;
        case "both":
          await onDeleteBoth();
          break;
      }
      handleClose();
    } catch (error) {
      console.error("Failed to delete:", error);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="delete-confirm-modal">
      <div className="delete-confirm-modal__overlay" onClick={handleClose} />
      <div className="delete-confirm-modal__content">
        <div className="delete-confirm-modal__header">
          <h3 className="delete-confirm-modal__title">Delete Item</h3>
          <button
            type="button"
            className="delete-confirm-modal__close"
            onClick={handleClose}
            aria-label="Close"
            disabled={isDeleting}
          >
            <i className="fas fa-times" />
          </button>
        </div>
        <div className="delete-confirm-modal__body">
          <p className="delete-confirm-modal__message">
            Choose how you want to delete <strong>"{itemTitle}"</strong>.
            <br />
            Please select an option below:
          </p>
          <div className="delete-confirm-modal__options">
            {hasDownloadedFiles && (
              <button
                type="button"
                className={`delete-confirm-modal__option ${
                  selectedOption === "files"
                    ? "delete-confirm-modal__option--selected"
                    : ""
                }`}
                onClick={() => handleOptionSelect("files")}
                disabled={isDeleting}
              >
                <i className="fas fa-file" />
                <div className="delete-confirm-modal__option-content">
                  <span className="delete-confirm-modal__option-title">
                    Delete Downloaded Files
                  </span>
                  <span className="delete-confirm-modal__option-description">
                    Remove downloaded files but keep in library
                  </span>
                </div>
              </button>
            )}
            <button
              type="button"
              className={`delete-confirm-modal__option ${
                selectedOption === "library"
                  ? "delete-confirm-modal__option--selected"
                  : ""
              }`}
              onClick={() => handleOptionSelect("library")}
              disabled={isDeleting}
            >
              <i className="fas fa-bookmark" />
              <div className="delete-confirm-modal__option-content">
                <span className="delete-confirm-modal__option-title">
                  Delete from Library
                </span>
                <span className="delete-confirm-modal__option-description">
                  Remove from library but keep downloaded files
                </span>
              </div>
            </button>
            {hasDownloadedFiles && (
              <button
                type="button"
                className={`delete-confirm-modal__option ${
                  selectedOption === "both"
                    ? "delete-confirm-modal__option--selected"
                    : ""
                }`}
                onClick={() => handleOptionSelect("both")}
                disabled={isDeleting}
              >
                <i className="fas fa-trash" />
                <div className="delete-confirm-modal__option-content">
                  <span className="delete-confirm-modal__option-title">
                    Delete Both
                  </span>
                  <span className="delete-confirm-modal__option-description">
                    Remove from library and delete downloaded files
                  </span>
                </div>
              </button>
            )}
          </div>
        </div>
        <div className="delete-confirm-modal__actions">
          <button
            type="button"
            className="delete-confirm-modal__cancel btn-secondary"
            onClick={handleClose}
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
                <i className="fas fa-check" />
                <span>Confirm</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

