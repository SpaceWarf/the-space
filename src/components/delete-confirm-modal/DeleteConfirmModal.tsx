import { useEffect, useMemo, useState } from "react";
import { useBodyScrollLock } from "../../hooks";
import type { Item, ItemStatus } from "../../state/item";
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
  /** Whether the item is admin-locked - if true, file deletion is disabled */
  isAdminLocked?: boolean;
  /** Current item status - used to determine if lock is from current user */
  itemStatus?: ItemStatus;
  /** Item's TMDB ID - used to count items in user's library */
  itemTmdbId?: number;
  /** User's items - used to count items with same tmdbId in to_watch/watching */
  userItems?: Item[];
  /** Item's media type - used to show TV show warnings */
  itemMediaType?: "movie" | "tv";
  /** Season number for TV season items - switches the TV warning to season scope */
  itemSeasonNumber?: number;
  /** Handler for closing the modal */
  onClose: () => void;
  /** Handler for deleting files only */
  onDeleteFiles: () => Promise<void>;
  /** Handler for the "primary" (non-file) removal - library or collection */
  onDeleteFromLibrary: () => Promise<void>;
  /** Handler for deleting both files and the primary removal */
  onDeleteBoth: () => Promise<void>;
  /** Whether deletion is in progress */
  isDeleting?: boolean;
  /** Modal heading (default: "Delete Item") */
  title?: string;
  /** Title of the primary removal option (default: "Delete from Library") */
  libraryOptionTitle?: string;
  /** Description of the primary removal option */
  libraryOptionDescription?: string;
  /** Title of the "both" option (default: "Delete Both") */
  bothOptionTitle?: string;
  /** Description of the "both" option */
  bothOptionDescription?: string;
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
  isAdminLocked = false,
  itemTmdbId,
  userItems = [],
  itemMediaType,
  itemSeasonNumber,
  onClose,
  onDeleteFiles,
  onDeleteFromLibrary,
  onDeleteBoth,
  isDeleting = false,
  title = "Delete Item",
  libraryOptionTitle = "Delete from Library",
  libraryOptionDescription = "Remove from library but keep downloaded files",
  bothOptionTitle = "Delete Both",
  bothOptionDescription = "Remove from library and delete downloaded files",
}: DeleteConfirmModalProps) {
  // Lock body scroll when modal is open
  useBodyScrollLock(isOpen);

  /**
   * Counts how many items with the same tmdbId are in the user's library
   * in "to_watch" or "watching" status
   */
  const userItemsCount = useMemo(() => {
    if (!itemTmdbId) {
      return 0;
    }
    return userItems.filter(
      (item) =>
        item.mediaType === itemMediaType && item.tmdbId === itemTmdbId &&
        (item.status === "to_watch" || item.status === "watching")
    ).length;
  }, [itemTmdbId, itemMediaType, userItems]);

  // Check if file deletion is locked
  // File deletion is locked if:
  // 1. The item is admin-locked, OR
  // 2. The delete lock count > userItemsCount (other users have items), OR
  // 3. deleteLockCount > 0 and userItemsCount === 0 (user has no items but lock exists)
  // If the delete lock count equals the number of items in the user's library
  // with the same tmdbId in to_watch/watching status, then the user owns all
  // the items contributing to the lock count and should be able to delete.
  const isFileDeletionLocked =
    isAdminLocked ||
    deleteLockCount > userItemsCount ||
    (deleteLockCount > 0 && userItemsCount === 0);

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
   * Whether to show the TV show multi-season warning
   */
  const showTvShowWarning = useMemo(() => {
    return (
      itemMediaType === "tv" &&
      hasDownloadedFiles &&
      (selectedOption === "files" || selectedOption === "both")
    );
  }, [itemMediaType, hasDownloadedFiles, selectedOption]);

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
          <h3 className="delete-confirm-modal__title">{title}</h3>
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
                {isAdminLocked
                  ? "This item is locked by an admin and cannot have its files removed. You can only remove it from your library."
                  : "This item is in other user's libraries and cannot have its files removed. You can only remove it from your library."}
              </p>
            </div>
          )}
          {showTvShowWarning && (
            <div className="delete-confirm-modal__warning delete-confirm-modal__warning--tv-show">
              <i className="fas fa-exclamation-triangle" />
              <p>
                {itemSeasonNumber !== undefined ? (
                  <>
                    <strong>Warning:</strong> Deleting files for this TV show
                    will delete only the episodes from{" "}
                    <strong>Season {itemSeasonNumber}</strong> on the server.
                    Other seasons are not affected. This action cannot be
                    undone.
                  </>
                ) : (
                  <>
                    <strong>Warning:</strong> Deleting files for this TV show
                    will delete files for <strong>all seasons</strong> of the
                    show on the server, not just the selected season. This
                    action cannot be undone.
                  </>
                )}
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
                } ${
                  isFileDeletionLocked
                    ? "delete-confirm-modal__option--disabled"
                    : ""
                }`}
                onClick={() => handleOptionSelect("files")}
                disabled={isDeleting || isFileDeletionLocked}
                title={
                  isFileDeletionLocked
                    ? isAdminLocked
                      ? "File deletion is locked by an admin"
                      : "File deletion is locked because this item is in other user's libraries"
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
                  {libraryOptionTitle}
                </span>
                <span className="delete-confirm-modal__option-description">
                  {libraryOptionDescription}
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
                } ${
                  isFileDeletionLocked
                    ? "delete-confirm-modal__option--disabled"
                    : ""
                }`}
                onClick={() => handleOptionSelect("both")}
                disabled={isDeleting || isFileDeletionLocked}
                title={
                  isFileDeletionLocked
                    ? isAdminLocked
                      ? "File deletion is locked by an admin"
                      : "File deletion is locked because this item is in other user's libraries"
                    : undefined
                }
              >
                <i className="fas fa-trash" />
                <div className="delete-confirm-modal__option-content">
                  <span className="delete-confirm-modal__option-title">
                    {bothOptionTitle}
                  </span>
                  <span className="delete-confirm-modal__option-description">
                    {bothOptionDescription}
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
