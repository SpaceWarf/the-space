import { ConfirmModal } from "../../../components/modal";
import type { User } from "../../../state/user";
import "../styles/delete-list-modal.scss";

type DeleteListModalProps = {
  isOpen: boolean;
  listName: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
  /** List of users this collection is shared with */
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
 * DeleteListModal component
 * Confirmation modal for deleting a list
 */
export function DeleteListModal({
  isOpen,
  listName,
  onClose,
  onDelete,
  isDeleting = false,
  sharedWith = [],
}: DeleteListModalProps) {
  const hasShares = sharedWith.length > 0;

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Collection"
      message={
        <>
          <div className="delete-list-modal__message">
            Are you sure you want to delete <strong>{listName}</strong>?
            {hasShares && (
              <>
                <br />
                <br />
                This collection is shared with {sharedWith.length} user{sharedWith.length !== 1 ? "s" : ""}:
              </>
            )}
          </div>
          {hasShares && (
            <div className="delete-list-modal__shared-list">
              {sharedWith.map((user) => (
                <div key={user.id} className="delete-list-modal__shared-item">
                  <div className="delete-list-modal__shared-avatar">
                    {getUserInitials(user)}
                  </div>
                  <span className="delete-list-modal__shared-name">
                    {user.name || "Unknown User"}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="delete-list-modal__warning">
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

