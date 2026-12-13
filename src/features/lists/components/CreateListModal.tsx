import { useState } from "react";
import { NameFormModal } from "../../../components/name-form-modal";

type CreateListModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string, description?: string) => Promise<void>;
  initialName?: string;
  /** Initial description value (edit flow); empty when creating */
  initialDescription?: string;
  isEditing?: boolean;
};

/**
 * CreateListModal component
 * Collection-specific wrapper around the shared NameFormModal. Adds an optional
 * one-line description field (task 018) via the shared modal's extra-fields
 * slot; the description state lives here and resets when the modal opens.
 */
export function CreateListModal({
  isOpen,
  onClose,
  onCreate,
  initialName = "",
  initialDescription = "",
  isEditing = false,
}: CreateListModalProps) {
  const [description, setDescription] = useState(initialDescription);

  return (
    <NameFormModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Collection" : "Create New Collection"}
      label="Collection Name"
      placeholder="Enter collection name..."
      fieldId="list-name"
      formId="create-list-form"
      className="create-list-modal"
      isEditing={isEditing}
      initialName={initialName}
      emptyError="Collection name cannot be empty"
      saveError="Failed to save collection"
      onOpenReset={() => setDescription(initialDescription)}
      onSubmit={async (name) => {
        // Empty descriptions are stored as the empty string so edits can clear
        // a previously set description (removeUndefinedValues only strips
        // undefined, so "" is what survives an update).
        await onCreate(name, description.trim());
      }}
      renderExtra={({ isSubmitting }) => (
        <div className="name-form-modal__field">
          <label
            htmlFor="list-description"
            className="name-form-modal__label"
          >
            Description (optional)
          </label>
          <input
            id="list-description"
            type="text"
            className="name-form-modal__input input-primary"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this collection for?"
            disabled={isSubmitting}
            aria-describedby="list-description-hint"
          />
          <span id="list-description-hint" className="name-form-modal__hint">
            One line; shown on the collection card and detail page.
          </span>
        </div>
      )}
    />
  );
}
