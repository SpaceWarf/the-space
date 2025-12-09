import { ConfirmModal } from "../../../components/modal";

type RemoveItemFromListModalProps = {
  isOpen: boolean;
  itemTitle: string;
  onClose: () => void;
  onRemove: () => Promise<void>;
  isRemoving?: boolean;
};

/**
 * RemoveItemFromListModal component
 * Confirmation modal for removing an item from a list
 */
export function RemoveItemFromListModal({
  isOpen,
  itemTitle,
  onClose,
  onRemove,
  isRemoving = false,
}: RemoveItemFromListModalProps) {
  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Remove Item from Collection"
      message={
        <>
          Are you sure you want to remove <strong>{itemTitle}</strong> from
          this collection?
          <br />
          This action cannot be undone.
        </>
      }
      confirmLabel="Remove"
      cancelLabel="Cancel"
      isProcessing={isRemoving}
      onConfirm={onRemove}
      danger
    />
  );
}

