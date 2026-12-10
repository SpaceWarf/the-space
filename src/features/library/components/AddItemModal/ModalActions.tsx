import { Spinner } from "../../../../components/spinner/spinner";
import type { TmdbEnrichedItem } from "../../../../state/tmdb";

/**
 * ModalActions component props
 */
type ModalActionsProps = {
  /** Selected item */
  selectedItem: TmdbEnrichedItem;
  /** Selected seasons (for TV shows) */
  selectedSeasons: number[];
  /** Whether item is a duplicate */
  isDuplicate: boolean;
  /** Whether item is being added */
  isAdding: boolean;
  /** Back button click handler */
  onBack: () => void;
  /** Add button click handler */
  onAdd: () => void;
  /** Ref for the add button (for focus management) */
  addButtonRef?: React.RefObject<HTMLButtonElement | null>;
};

/**
 * ModalActions component
 * Displays action buttons at the bottom of the modal
 */
export function ModalActions({
  selectedItem,
  selectedSeasons,
  isDuplicate,
  isAdding,
  onBack,
  onAdd,
  addButtonRef,
}: ModalActionsProps) {
  const isDisabled =
    isAdding ||
    isDuplicate ||
    (selectedItem.mediaType === "tv" && selectedSeasons.length === 0);

  return (
    <div className="add-item-modal__actions">
      <button
        type="button"
        className="add-item-modal__cancel btn-secondary"
        onClick={onBack}
        disabled={isAdding}
        aria-label="Go back to search"
      >
        Back
      </button>
      <button
        ref={addButtonRef}
        type="button"
        className="add-item-modal__add btn-primary"
        onClick={onAdd}
        disabled={isDisabled}
        aria-label={
          selectedItem.mediaType === "tv"
            ? `Add ${selectedSeasons.length} season${selectedSeasons.length !== 1 ? "s" : ""} to library`
            : "Add to library"
        }
      >
        {isAdding ? (
          <>
            <Spinner size="small" variant="dots" />
            <span>Adding...</span>
          </>
        ) : selectedItem.mediaType === "tv" ? (
          `Add ${selectedSeasons.length} Season${
            selectedSeasons.length !== 1 ? "s" : ""
          }`
        ) : (
          "Add to Library"
        )}
      </button>
    </div>
  );
}