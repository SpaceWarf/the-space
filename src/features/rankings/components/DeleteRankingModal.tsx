import { ConfirmModal } from "../../../components/modal";
import type { User } from "../../../state/user";
import "../styles/delete-ranking-modal.scss";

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
 * Gets user initials for avatar display
 */
const getUserInitials = (user: User): string => {
  if (!user.name) {
    return "U";
  }
  const name = user.name.trim();
  const parts = name.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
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
  sharedWith = [],
}: DeleteRankingModalProps) {
  const hasShares = sharedWith.length > 0;

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Ranking"
      message={
        <>
          <div className="delete-ranking-modal__message">
            Are you sure you want to delete <strong>{rankingName}</strong>?
            {hasShares && (
              <>
                <br />
                <br />
                This ranking is shared with {sharedWith.length} user{sharedWith.length !== 1 ? "s" : ""}:
              </>
            )}
          </div>
          {hasShares && (
            <div className="delete-ranking-modal__shared-list">
              {sharedWith.map((user) => (
                <div key={user.id} className="delete-ranking-modal__shared-item">
                  <div className="delete-ranking-modal__shared-avatar">
                    {getUserInitials(user)}
                  </div>
                  <span className="delete-ranking-modal__shared-name">
                    {user.name || "Unknown User"}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="delete-ranking-modal__warning">
            This action cannot be undone.
          </div>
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

