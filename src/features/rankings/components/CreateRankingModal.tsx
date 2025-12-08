import { useState } from "react";
import "../styles/create-ranking-modal.scss";

type CreateRankingModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
  initialName?: string;
  isEditing?: boolean;
};

/**
 * CreateRankingModal component
 * Modal for creating or editing a ranking name
 */
export function CreateRankingModal({
  isOpen,
  onClose,
  onCreate,
  initialName = "",
  isEditing = false,
}: CreateRankingModalProps) {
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
      setError("Ranking name cannot be empty");
      return;
    }

    try {
      setIsCreating(true);
      await onCreate(name.trim());
      setName("");
      onClose();
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to save ranking";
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
    <div className="create-ranking-modal" onClick={handleClose}>
      <div
        className="create-ranking-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="create-ranking-modal__header">
          <h2 className="create-ranking-modal__title">
            {isEditing ? "Edit Ranking" : "Create New Ranking"}
          </h2>
          <button
            type="button"
            className="create-ranking-modal__close"
            onClick={handleClose}
            disabled={isCreating}
            aria-label="Close"
          >
            <i className="fas fa-times" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="create-ranking-modal__form">
          <div className="create-ranking-modal__field">
            <label htmlFor="ranking-name" className="create-ranking-modal__label">
              Ranking Name
            </label>
            <input
              id="ranking-name"
              type="text"
              className="create-ranking-modal__input input-primary"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter ranking name..."
              disabled={isCreating}
              autoFocus
            />
            {error && (
              <div className="create-ranking-modal__error">{error}</div>
            )}
          </div>

          <div className="create-ranking-modal__actions">
            <button
              type="button"
              className="create-ranking-modal__button create-ranking-modal__button--secondary"
              onClick={handleClose}
              disabled={isCreating}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="create-ranking-modal__button create-ranking-modal__button--primary"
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

