import { ShareEntityModal } from "../../../components/share-entity-modal";
import { FirestoreService } from "../../../services/firestore";
import type { Ranking } from "../../../state/ranking";
import type { ShareRequest } from "../../../state/share-request";

type ShareRankingModalProps = {
  isOpen: boolean;
  onClose: () => void;
  ranking: Ranking;
};

/**
 * ShareRankingModal component
 * Ranking-specific wrapper around the shared ShareEntityModal.
 */
export function ShareRankingModal({
  isOpen,
  onClose,
  ranking,
}: ShareRankingModalProps) {
  return (
    <ShareEntityModal
      isOpen={isOpen}
      onClose={onClose}
      entityName={ranking.name}
      entityLabel="ranking"
      matchesEntity={(req: ShareRequest) => req.rankingId === ranking.id}
      createShareRequest={async (fromUserId, toUserId) => {
        await FirestoreService.createShareRequest(
          undefined,
          ranking.id,
          fromUserId,
          toUserId
        );
      }}
      unshare={async (fromUserId, toUserId) => {
        await FirestoreService.unshareCollection(
          undefined,
          ranking.id,
          fromUserId,
          toUserId
        );
      }}
    />
  );
}
