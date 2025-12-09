import { ConfirmModal } from "../../../components/modal";

type RemoveItemFromRankingModalProps = {
  isOpen: boolean;
  itemTitle: string;
  onClose: () => void;
  onRemove: () => Promise<void>;
  isRemoving?: boolean;
};

/**
 * RemoveItemFromRankingModal component
 * Confirmation modal for removing an item from a ranking
 */
export function RemoveItemFromRankingModal({
  isOpen,
  itemTitle,
  onClose,
  onRemove,
  isRemoving = false,
}: RemoveItemFromRankingModalProps) {
  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Remove Item from Ranking"
      message={
        <>
          Are you sure you want to remove <strong>{itemTitle}</strong> from
          this ranking?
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

