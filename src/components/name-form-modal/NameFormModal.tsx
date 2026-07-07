import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { BaseModal } from "../modal";
import { Spinner } from "../spinner/spinner";
import "./name-form-modal.scss";

/**
 * Context passed to {@link NameFormModalProps.renderExtra} so extra fields can
 * read and update the shared name value (e.g. auto-fill from a selection).
 */
export type NameFormRenderContext = {
  name: string;
  setName: (value: string) => void;
  isSubmitting: boolean;
};

type NameFormModalProps = {
  isOpen: boolean;
  onClose: () => void;
  /** Modal title */
  title: string;
  /** Field label */
  label: string;
  /** Input placeholder */
  placeholder: string;
  /** DOM id for the input */
  fieldId: string;
  /** DOM id for the form (links the footer submit button) */
  formId: string;
  /** Class applied to the modal (for entity-specific scoping) */
  className: string;
  /** Whether the modal is in edit mode (changes button labels) */
  isEditing?: boolean;
  /** Initial name value */
  initialName?: string;
  /** Error shown when the name is empty */
  emptyError: string;
  /** Fallback error shown when submission fails without a message */
  saveError: string;
  /** Submits the trimmed name; may throw to surface an error */
  onSubmit: (name: string) => Promise<void>;
  /** Optional extra fields rendered beneath the name field */
  renderExtra?: (ctx: NameFormRenderContext) => ReactNode;
  /** Invoked when the modal opens so extra-field state can reset */
  onOpenReset?: () => void;
};

/**
 * NameFormModal component
 * Shared modal for creating/editing a named entity (collection or ranking).
 * Owns the name field, validation, error, and submit state; entity-specific
 * extra fields are provided via {@link NameFormModalProps.renderExtra}.
 */
export function NameFormModal({
  isOpen,
  onClose,
  title,
  label,
  placeholder,
  fieldId,
  formId,
  className,
  isEditing = false,
  initialName = "",
  emptyError,
  saveError,
  onSubmit,
  renderExtra,
  onOpenReset,
}: NameFormModalProps) {
  const [name, setName] = useState(initialName);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Resets state when the modal opens or the initial name changes.
   */
  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setError(null);
      onOpenReset?.();
    }
    // onOpenReset intentionally omitted to avoid re-running on identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialName]);

  /**
   * Validates and submits the form.
   */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError(emptyError);
      return;
    }
    try {
      setIsSubmitting(true);
      await onSubmit(name.trim());
      setName("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : saveError);
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Closes the modal when not mid-submission.
   */
  const handleClose = () => {
    if (!isSubmitting) {
      setName(initialName);
      setError(null);
      onClose();
    }
  };

  const footer = (
    <>
      <button
        type="button"
        className="name-form-modal__button name-form-modal__button--secondary"
        onClick={handleClose}
        disabled={isSubmitting}
        aria-label="Cancel"
      >
        Cancel
      </button>
      <button
        type="submit"
        form={formId}
        className="name-form-modal__button name-form-modal__button--primary"
        disabled={isSubmitting || !name.trim()}
        aria-label={isEditing ? "Save" : "Create"}
      >
        {isSubmitting ? (
          <>
            <Spinner size="small" variant="dots" />
            <span>{isEditing ? "Saving..." : "Creating..."}</span>
          </>
        ) : isEditing ? (
          "Save"
        ) : (
          "Create"
        )}
      </button>
    </>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      footer={footer}
      className={className}
    >
      <form id={formId} onSubmit={handleSubmit} className="name-form-modal__form">
        <div className="name-form-modal__field">
          <label htmlFor={fieldId} className="name-form-modal__label">
            {label}
          </label>
          <input
            id={fieldId}
            type="text"
            className="name-form-modal__input input-primary"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={placeholder}
            disabled={isSubmitting}
            autoFocus
            aria-required="true"
            aria-invalid={error !== null}
            aria-describedby={error ? `${fieldId}-error` : undefined}
          />
          {error && (
            <div
              id={`${fieldId}-error`}
              className="name-form-modal__error"
              role="alert"
            >
              {error}
            </div>
          )}
        </div>
        {renderExtra?.({ name, setName, isSubmitting })}
      </form>
    </BaseModal>
  );
}
