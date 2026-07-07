import { ShareEntityModal } from "../../../components/share-entity-modal";
import { FirestoreService } from "../../../services/firestore";
import type { List } from "../../../state/list";
import type { ShareRequest } from "../../../state/share-request";

type ShareListModalProps = {
  isOpen: boolean;
  onClose: () => void;
  list: List;
  /** Optional - kept for backward compatibility but not used */
  onShare?: () => Promise<void>;
};

/**
 * ShareListModal component
 * Collection-specific wrapper around the shared ShareEntityModal.
 */
export function ShareListModal({ isOpen, onClose, list }: ShareListModalProps) {
  return (
    <ShareEntityModal
      isOpen={isOpen}
      onClose={onClose}
      entityName={list.name}
      entityLabel="collection"
      matchesEntity={(req: ShareRequest) => req.listId === list.id}
      createShareRequest={async (fromUserId, toUserId) => {
        await FirestoreService.createShareRequest(
          list.id,
          undefined,
          fromUserId,
          toUserId
        );
      }}
      unshare={async (fromUserId, toUserId) => {
        await FirestoreService.unshareCollection(
          list.id,
          undefined,
          fromUserId,
          toUserId
        );
      }}
    />
  );
}
