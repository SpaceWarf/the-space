import { DeleteEntityModal } from "../../../components/delete-entity-modal";
import type { User } from "../../../state/user";

type DeleteRankingModalProps = {
  isOpen: boolean;
  rankingName: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
  /** List of users this ranking is shared with */
  sharedWith?: User[];
};

/**
 * DeleteRankingModal component
 * Ranking-specific wrapper around the shared DeleteEntityModal.
 */
export function DeleteRankingModal({
  isOpen,
  rankingName,
  onClose,
  onDelete,
  isDeleting = false,
  sharedWith = [],
}: DeleteRankingModalProps) {
  return (
    <DeleteEntityModal
      isOpen={isOpen}
      title="Delete Ranking"
      entityName={rankingName}
      entityLabel="ranking"
      onClose={onClose}
      onDelete={onDelete}
      isDeleting={isDeleting}
      sharedWith={sharedWith}
    />
  );
}
