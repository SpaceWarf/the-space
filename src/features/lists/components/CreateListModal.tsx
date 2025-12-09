import { useState, useEffect } from "react";
import { BaseModal } from "../../../components/modal";
import { Spinner } from "../../../components/spinner/spinner";
import "../styles/create-list-modal.scss";

type CreateListModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
  initialName?: string;
  isEditing?: boolean;
};

/**
 * CreateListModal component
 * Modal for creating or editing a list name
 */
export function CreateListModal({
  isOpen,
  onClose,
  onCreate,
  initialName = "",
  isEditing = false,
}: CreateListModalProps) {
  const [name, setName] = useState(initialName);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Resets form when modal opens/closes or initialName changes
   */
  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setError(null);
    }
  }, [isOpen, initialName]);

  /**
   * Handles form submission
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Collection name cannot be empty");
      return;
    }

    try {
      setIsCreating(true);
      await onCreate(name.trim());
      setName("");
      onClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to save collection";
      setError(errorMessage);
    } finally {
      setIsCreating(false);
    }
  };

  /**
   * Handles modal close
   */
  const handleClose = () => {
    if (!isCreating) {
      setName(initialName);
      setError(null);
      onClose();
    }
  };

  const footer = (
    <>
      <button
        type="button"
        className="create-list-modal__button create-list-modal__button--secondary"
        onClick={handleClose}
        disabled={isCreating}
        aria-label="Cancel"
      >
        Cancel
      </button>
      <button
        type="submit"
        form="create-list-form"
        className="create-list-modal__button create-list-modal__button--primary"
        disabled={isCreating || !name.trim()}
        aria-label={isEditing ? "Save collection" : "Create collection"}
      >
        {isCreating ? (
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
      title={isEditing ? "Edit Collection" : "Create New Collection"}
      footer={footer}
      className="create-list-modal"
    >
      <form
        id="create-list-form"
        onSubmit={handleSubmit}
        className="create-list-modal__form"
      >
        <div className="create-list-modal__field">
          <label htmlFor="list-name" className="create-list-modal__label">
            Collection Name
          </label>
          <input
            id="list-name"
            type="text"
            className="create-list-modal__input input-primary"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter collection name..."
            disabled={isCreating}
            autoFocus
            aria-required="true"
            aria-invalid={error !== null}
            aria-describedby={error ? "list-name-error" : undefined}
          />
          {error && (
            <div id="list-name-error" className="create-list-modal__error" role="alert">
              {error}
            </div>
          )}
        </div>
      </form>
    </BaseModal>
  );
}

