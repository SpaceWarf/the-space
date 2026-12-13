import { DeleteEntityModal } from "../../../components/delete-entity-modal";
import type { User } from "../../../state/user";

type DeleteListModalProps = {
  isOpen: boolean;
  listName: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
  /** List of users this collection is shared with */
  sharedWith?: User[];
  /** Whether the share recipients are still being resolved (017) */
  sharedWithLoading?: boolean;
};

/**
 * DeleteListModal component
 * Collection-specific wrapper around the shared DeleteEntityModal.
 */
export function DeleteListModal({
  isOpen,
  listName,
  onClose,
  onDelete,
  isDeleting = false,
  sharedWith = [],
  sharedWithLoading = false,
}: DeleteListModalProps) {
  return (
    <DeleteEntityModal
      isOpen={isOpen}
      title="Delete Collection"
      entityName={listName}
      entityLabel="collection"
      onClose={onClose}
      onDelete={onDelete}
      isDeleting={isDeleting}
      sharedWith={sharedWith}
      sharedWithLoading={sharedWithLoading}
    />
  );
}
