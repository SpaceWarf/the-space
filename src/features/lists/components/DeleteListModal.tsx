import { ConfirmModal } from "../../../components/modal";

type DeleteListModalProps = {
  isOpen: boolean;
  listName: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
};

/**
 * DeleteListModal component
 * Confirmation modal for deleting a list
 */
export function DeleteListModal({
  isOpen,
  listName,
  onClose,
  onDelete,
  isDeleting = false,
}: DeleteListModalProps) {
  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Collection"
      message={
        <>
          Are you sure you want to delete <strong>{listName}</strong>?
          <br />
          This action cannot be undone.
        </>
      }
      confirmLabel="Delete"
      cancelLabel="Cancel"
      isProcessing={isDeleting}
      onConfirm={onDelete}
      danger
    />
  );
}

