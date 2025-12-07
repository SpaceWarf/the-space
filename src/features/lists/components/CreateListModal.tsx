import { useState } from "react";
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

  if (!isOpen) {
    return null;
  }

  return (
    <div className="create-list-modal" onClick={handleClose}>
      <div
        className="create-list-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="create-list-modal__header">
          <h2 className="create-list-modal__title">
            {isEditing ? "Edit Collection" : "Create New Collection"}
          </h2>
          <button
            type="button"
            className="create-list-modal__close"
            onClick={handleClose}
            disabled={isCreating}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="create-list-modal__form">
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
            />
            {error && (
              <div className="create-list-modal__error">{error}</div>
            )}
          </div>

          <div className="create-list-modal__actions">
            <button
              type="button"
              className="create-list-modal__button create-list-modal__button--secondary"
              onClick={handleClose}
              disabled={isCreating}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="create-list-modal__button create-list-modal__button--primary"
              disabled={isCreating || !name.trim()}
            >
              {isCreating
                ? isEditing
                  ? "Saving..."
                  : "Creating..."
                : isEditing
                ? "Save"
                : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

