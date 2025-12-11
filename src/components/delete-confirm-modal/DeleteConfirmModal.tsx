import { useEffect, useState } from "react";
import type { ItemStatus } from "../../state/item";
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
  /** Delete lock count - if > 0, file deletion is disabled */
  deleteLockCount?: number;
  /** Current item status - used to determine if lock is from current user */
  itemStatus?: ItemStatus;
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
  deleteLockCount = 0,
  itemStatus,
  onClose,
  onDeleteFiles,
  onDeleteFromLibrary,
  onDeleteBoth,
  isDeleting = false,
}: DeleteConfirmModalProps) {
  // Check if file deletion is locked
  // If lock count is 1 and item is in to_watch or watching, the current user
  // is the only one with it in that status, so allow deletion
  // Otherwise, if lock count > 0, prevent deletion
  const isFileDeletionLocked =
    deleteLockCount > 1 ||
    (deleteLockCount === 1 &&
      itemStatus !== "to_watch" &&
      itemStatus !== "watching");

  // Pre-select the first available option
  const getInitialOption = (): DeleteOption => {
    // If file deletion is locked, default to library option
    if (isFileDeletionLocked) {
      return "library";
    }
    if (hasDownloadedFiles) {
      return "files";
    }
    return "library";
  };

  const [selectedOption, setSelectedOption] = useState<DeleteOption>(() => {
    return getInitialOption();
  });

  /**
   * Reset to first available option when modal opens
   */
  useEffect(() => {
    if (isOpen) {
      // If file deletion is locked, default to library option
      if (isFileDeletionLocked) {
        setSelectedOption("library");
      } else if (hasDownloadedFiles) {
        setSelectedOption("files");
      } else {
        setSelectedOption("library");
      }
    }
  }, [isOpen, hasDownloadedFiles, isFileDeletionLocked]);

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
          {isFileDeletionLocked && hasDownloadedFiles && (
            <div className="delete-confirm-modal__warning">
              <i className="fas fa-exclamation-triangle" />
              <p>
                This item is in other user{"'"}s libraries and cannot have its
                files removed. You can only remove it from your library.
              </p>
            </div>
          )}
          <div className="delete-confirm-modal__options">
            {hasDownloadedFiles && (
              <button
                type="button"
                className={`delete-confirm-modal__option ${
                  selectedOption === "files"
                    ? "delete-confirm-modal__option--selected"
                    : ""
                } ${isFileDeletionLocked ? "delete-confirm-modal__option--disabled" : ""}`}
                onClick={() => handleOptionSelect("files")}
                disabled={isDeleting || isFileDeletionLocked}
                title={
                  isFileDeletionLocked
                    ? "File deletion is locked because this item is in other user's libraries"
                    : undefined
                }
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
                } ${isFileDeletionLocked ? "delete-confirm-modal__option--disabled" : ""}`}
                onClick={() => handleOptionSelect("both")}
                disabled={isDeleting || isFileDeletionLocked}
                title={
                  isFileDeletionLocked
                    ? "File deletion is locked because this item is in other user's libraries"
                    : undefined
                }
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

