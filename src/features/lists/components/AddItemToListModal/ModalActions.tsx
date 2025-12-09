import { Spinner } from "../../../../components/spinner/spinner";

type ModalActionsProps = {
  isAdding: boolean;
  isAlreadyInList: boolean;
  isInLibrary: boolean;
  onBack: () => void;
  onAdd: () => void;
};

/**
 * ModalActions component
 * Displays action buttons at the bottom of the modal
 */
export function ModalActions({
  isAdding,
  isAlreadyInList,
  isInLibrary,
  onBack,
  onAdd,
}: ModalActionsProps) {
  return (
    <div className="add-item-to-list-modal__actions">
      <button
        type="button"
        className="add-item-to-list-modal__cancel btn-secondary"
        onClick={onBack}
        disabled={isAdding}
        aria-label="Go back to search"
      >
        Back
      </button>
      <button
        type="button"
        className="add-item-to-list-modal__add btn-primary"
        onClick={onAdd}
        disabled={isAdding || isAlreadyInList}
        aria-label={
          isInLibrary
            ? "Add to collection"
            : "Add to collection and library"
        }
      >
        {isAdding ? (
          <>
            <Spinner size="small" variant="dots" />
            <span>Adding...</span>
          </>
        ) : isInLibrary ? (
          "Add to Collection"
        ) : (
          "Add to Collection & Library"
        )}
      </button>
    </div>
  );
}


