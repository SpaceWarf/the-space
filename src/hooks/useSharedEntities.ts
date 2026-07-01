import { useContext, useMemo } from "react";
import { DataContext } from "../contexts/DataContext";
import type { ShareRequest } from "../state/share-request";

/**
 * Which shareable entity type to compute share metadata for.
 */
export type SharedEntityKind = "list" | "ranking";

/**
 * Information about who shared a given entity with the current user.
 */
export type SharedInfo = {
  /** The originating share request id */
  shareRequestId: string;
  /** The user id that shared the entity */
  sharedBy: string;
};

/**
 * Result of {@link useSharedEntities}.
 */
export type SharedEntities = {
  /** Accepted share requests where the current user is the recipient */
  acceptedShareRequests: ShareRequest[];
  /** Map of entity id to share info (entities shared with the current user) */
  sharedMap: Map<string, SharedInfo>;
  /** Map of entity id to share count (entities the current user shares out) */
  shareCountMap: Map<string, number>;
};

/**
 * Reads the entity id (listId or rankingId) for the given kind.
 */
function getEntityId(
  request: ShareRequest,
  kind: SharedEntityKind
): string | undefined {
  return kind === "list" ? request.listId : request.rankingId;
}

/**
 * useSharedEntities hook
 * Computes the share-request maps shared by the Collections and Rankings index
 * pages: accepted incoming shares, an entity->sharer map, and an entity->share
 * count map for entities the current user has shared with others.
 *
 * @param kind - Whether to operate on lists (collections) or rankings.
 * @returns The computed share metadata.
 */
export function useSharedEntities(kind: SharedEntityKind): SharedEntities {
  const { userData, shareRequests } = useContext(DataContext);

  const acceptedShareRequests = useMemo(() => {
    if (!userData) {
      return [];
    }
    return shareRequests.filter(
      (req) =>
        req.status === "accepted" &&
        req.toUserId === userData.id &&
        !req.deleted
    );
  }, [shareRequests, userData]);

  const sharedMap = useMemo(() => {
    const map = new Map<string, SharedInfo>();
    acceptedShareRequests.forEach((req) => {
      const entityId = getEntityId(req, kind);
      if (entityId) {
        map.set(entityId, {
          shareRequestId: req.id,
          sharedBy: req.fromUserId,
        });
      }
    });
    return map;
  }, [acceptedShareRequests, kind]);

  const shareCountMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!userData) {
      return map;
    }
    shareRequests
      .filter(
        (req) =>
          (req.status === "accepted" || req.status === "pending") &&
          req.fromUserId === userData.id &&
          getEntityId(req, kind) !== undefined &&
          !req.deleted
      )
      .forEach((req) => {
        const entityId = getEntityId(req, kind);
        if (entityId) {
          map.set(entityId, (map.get(entityId) ?? 0) + 1);
        }
      });
    return map;
  }, [shareRequests, userData, kind]);

  return { acceptedShareRequests, sharedMap, shareCountMap };
}
