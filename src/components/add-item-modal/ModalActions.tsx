import { Spinner } from "../spinner/spinner";

/**
 * ModalActions component props
 */
type ModalActionsProps = {
  /** Label for the primary add button */
  addLabel: string;
  /** Whether the add button is disabled */
  isDisabled: boolean;
  /** Whether an add is in progress */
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
  addLabel,
  isDisabled,
  isAdding,
  onBack,
  onAdd,
  addButtonRef,
}: ModalActionsProps) {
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
        disabled={isAdding || isDisabled}
        aria-label={addLabel}
      >
        {isAdding ? (
          <>
            <Spinner size="small" variant="dots" />
            <span>Adding...</span>
          </>
        ) : (
          addLabel
        )}
      </button>
    </div>
  );
}
