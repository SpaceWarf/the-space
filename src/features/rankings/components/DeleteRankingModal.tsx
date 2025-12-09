import { ConfirmModal } from "../../../components/modal";

type DeleteRankingModalProps = {
  isOpen: boolean;
  rankingName: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
};

/**
 * DeleteRankingModal component
 * Confirmation modal for deleting a ranking
 */
export function DeleteRankingModal({
  isOpen,
  rankingName,
  onClose,
  onDelete,
  isDeleting = false,
}: DeleteRankingModalProps) {
  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Ranking"
      message={
        <>
          Are you sure you want to delete <strong>{rankingName}</strong>?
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

