import { ConfirmModal } from "../modal";
import type { User } from "../../state/user";
import { getUserInitials } from "../../utils/userInitials";
import "./delete-entity-modal.scss";

type DeleteEntityModalProps = {
  isOpen: boolean;
  /** Modal title, e.g. "Delete Collection" */
  title: string;
  /** Display name of the entity being deleted */
  entityName: string;
  /** Lowercase entity label, e.g. "collection" or "ranking" */
  entityLabel: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
  isDeleting?: boolean;
  /** Users this entity is shared with (shown as a warning list) */
  sharedWith?: User[];
  /** Whether the share recipients are still being resolved (017) */
  sharedWithLoading?: boolean;
};

/**
 * DeleteEntityModal component
 * Shared delete-confirmation modal for collections and rankings. Warns when
 * the entity is shared and lists the recipients.
 */
export function DeleteEntityModal({
  isOpen,
  title,
  entityName,
  entityLabel,
  onClose,
  onDelete,
  isDeleting = false,
  sharedWith = [],
  sharedWithLoading = false,
}: DeleteEntityModalProps) {
  const hasShares = sharedWith.length > 0;

  return (
    <ConfirmModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      message={
        <>
          <div className="delete-entity-modal__message">
            Are you sure you want to delete <strong>{entityName}</strong>?
            {hasShares && (
              <>
                <br />
                <br />
                This {entityLabel} is shared with {sharedWith.length} user
                {sharedWith.length !== 1 ? "s" : ""}:
              </>
            )}
          </div>
          {sharedWithLoading && sharedWith.length === 0 && (
            <div className="delete-entity-modal__shared-loading">
              <i className="fas fa-spinner fa-spin" aria-hidden="true" />
              <span>Loading share recipients...</span>
            </div>
          )}
          {hasShares && (
            <div className="delete-entity-modal__shared-list">
              {sharedWith.map((user) => (
                <div key={user.id} className="delete-entity-modal__shared-item">
                  <div className="delete-entity-modal__shared-avatar">
                    {getUserInitials(user)}
                  </div>
                  <span className="delete-entity-modal__shared-name">
                    {user.name || "Unknown User"}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="delete-entity-modal__warning">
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
