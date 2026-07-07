import { NameFormModal } from "../../../components/name-form-modal";

type CreateListModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string) => Promise<void>;
  initialName?: string;
  isEditing?: boolean;
};

/**
 * CreateListModal component
 * Collection-specific wrapper around the shared NameFormModal.
 */
export function CreateListModal({
  isOpen,
  onClose,
  onCreate,
  initialName = "",
  isEditing = false,
}: CreateListModalProps) {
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
      onSubmit={onCreate}
    />
  );
}
