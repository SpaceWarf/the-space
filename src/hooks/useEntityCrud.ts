import { useCallback, useMemo } from "react";
import { FirestoreService } from "../services/firestore";
import { ErrorHandler } from "../utils/errorHandler";
import type { ListItemMetadata } from "../state/list";
import type { User } from "../state/user";
import { useSharedEntities } from "./useSharedEntities";
import { useToast } from "./useToast";

/**
 * Which shareable entity family the CRUD hook operates on.
 */
export type EntityCrudKind = "list" | "ranking";

/**
 * Optional seed payload for creating an entity. Which fields apply depends on
 * the kind: rankings use `listId`/`unrankedItems` (a ranking linked to a
 * collection starts with the collection's items as unranked items);
 * collections use `description` (task 018).
 */
export type CreateEntitySeed = {
  /** ID of the collection this ranking is linked to */
  listId?: string;
  /** Unranked items seeded from the linked collection */
  unrankedItems?: ListItemMetadata[];
  /** Optional plain-text description of what the collection is for */
  description?: string;
};

type UseEntityCrudOptions = {
  /** Which entity family to operate on */
  kind: EntityCrudKind;
  /** The current user (null when not authenticated) */
  userData: User | null;
  /** All users (used to resolve shared-with recipients for the delete modal) */
  allUsers: User[];
  /** Refreshes the entity cache after a mutation */
  refreshEntities: () => Promise<void>;
};

/**
 * Result of {@link useEntityCrud}.
 */
export type EntityCrudHandlers = {
  /** Creates a new collection or ranking (toasts + rethrows on failure) */
  create: (name: string, seed?: CreateEntitySeed) => Promise<void>;
  /**
   * Renames a collection or ranking (toasts + rethrows on failure). For
   * collections, `description` updates the optional description too; pass
   * `undefined` to leave an existing description untouched.
   */
  rename: (entityId: string, name: string, description?: string) => Promise<void>;
  /** Deletes a collection or ranking (toasts + rethrows on failure) */
  remove: (entityId: string) => Promise<void>;
  /** Toggles the pin flag (toasts on failure) */
  togglePin: (entityId: string, pinned: boolean) => Promise<void>;
  /**
   * Removes a shared collection/ranking from the user's view (toasts).
   * Resolves true when a matching accepted share request was removed, so
   * callers that navigate on success (the detail pages) can distinguish a
   * successful removal from a no-op or failure.
   */
  removeShared: (entityId: string) => Promise<boolean>;
  /** Resolves the users a collection/ranking is shared with (for the delete modal) */
  getSharedWith: (entityId: string) => Promise<User[]>;
};

/**
 * Shared collection/ranking CRUD + remove-shared handlers. The Home page, the
 * Collections/Rankings hubs, and the List/Ranking Detail pages mirror each
 * other; this hook makes the behavior exist once. Error handling is
 * standardized on ErrorHandler.handle + toast (the hubs previously used bare
 * console.error and had no catch on create).
 */
export function useEntityCrud({
  kind,
  userData,
  allUsers,
  refreshEntities,
}: UseEntityCrudOptions): EntityCrudHandlers {
  const toast = useToast();
  const { acceptedShareRequests } = useSharedEntities(kind);

  const entityLabel = kind === "list" ? "Collection" : "Ranking";
  const entityLabelLower = kind === "list" ? "collection" : "ranking";

  /**
   * Handles a mutation failure consistently: log + user-facing toast.
   */
  const handleMutationError = useCallback(
    (error: unknown, context: string): never => {
      const errorMessage = ErrorHandler.handle(error, context);
      toast(errorMessage, "error");
      throw error;
    },
    [toast]
  );

  /**
   * Creates a new collection or ranking.
   */
  const create = useCallback(
    async (name: string, seed?: CreateEntitySeed) => {
      if (!userData) {
        throw new Error("User not logged in");
      }
      try {
        if (kind === "list") {
          await FirestoreService.createList(userData.id, {
            name,
            items: [],
            ...(seed?.description !== undefined && {
              description: seed.description,
            }),
          });
        } else {
          await FirestoreService.createRanking(userData.id, {
            name,
            items: [],
            unrankedItems: seed?.unrankedItems ?? [],
            ...(seed?.listId && { listId: seed.listId }),
          });
        }
        await refreshEntities();
      } catch (error) {
        handleMutationError(error, `Create ${entityLabel}`);
      }
    },
    [kind, userData, refreshEntities, handleMutationError, entityLabel]
  );

  /**
   * Renames a collection or ranking.
   */
  const rename = useCallback(
    async (entityId: string, name: string, description?: string) => {
      try {
        if (kind === "list") {
          await FirestoreService.updateList(entityId, {
            name,
            ...(description !== undefined && { description }),
          });
        } else {
          await FirestoreService.updateRanking(entityId, { name });
        }
        await refreshEntities();
      } catch (error) {
        handleMutationError(error, `Rename ${entityLabel}`);
      }
    },
    [kind, refreshEntities, handleMutationError, entityLabel]
  );

  /**
   * Deletes a collection or ranking.
   */
  const remove = useCallback(
    async (entityId: string) => {
      try {
        if (kind === "list") {
          await FirestoreService.deleteList(entityId);
        } else {
          await FirestoreService.deleteRanking(entityId);
        }
        await refreshEntities();
      } catch (error) {
        handleMutationError(error, `Delete ${entityLabel}`);
      }
    },
    [kind, refreshEntities, handleMutationError, entityLabel]
  );

  /**
   * Toggles the pin flag of a collection or ranking.
   */
  const togglePin = useCallback(
    async (entityId: string, pinned: boolean) => {
      try {
        if (kind === "list") {
          await FirestoreService.updateList(entityId, { pinned });
        } else {
          await FirestoreService.updateRanking(entityId, { pinned });
        }
        await refreshEntities();
      } catch (error) {
        const errorMessage = ErrorHandler.handle(
          error,
          `Toggle ${entityLabel} Pin`
        );
        toast(errorMessage, "error");
      }
    },
    [kind, refreshEntities, toast, entityLabel]
  );

  /**
   * Removes a shared collection/ranking from the user's view.
   * Resolves true when a matching accepted share request was removed.
   */
  const removeShared = useCallback(
    async (entityId: string): Promise<boolean> => {
      if (!userData) {
        return false;
      }

      try {
        const shareRequest = acceptedShareRequests.find(
          (req) =>
            (kind === "list" ? req.listId : req.rankingId) === entityId &&
            req.toUserId === userData.id
        );

        if (shareRequest) {
          if (kind === "list") {
            await FirestoreService.unshareCollection(
              entityId,
              undefined,
              shareRequest.fromUserId,
              userData.id
            );
          } else {
            await FirestoreService.unshareCollection(
              undefined,
              entityId,
              shareRequest.fromUserId,
              userData.id
            );
          }
          await refreshEntities();
          toast(
            kind === "list"
              ? "Collection removed from your collections"
              : "Ranking removed from your rankings",
            "success"
          );
          return true;
        }
        return false;
      } catch (error) {
        const errorMessage = ErrorHandler.handle(
          error,
          `Remove Shared ${entityLabel}`
        );
        toast(errorMessage, "error");
        return false;
      }
    },
    [kind, userData, acceptedShareRequests, refreshEntities, toast, entityLabel]
  );

  /**
   * Resolves the users a collection/ranking is shared with (accepted or
   * pending, sent by the current user). Falls back to an empty list on
   * failure so the delete modal can still open.
   */
  const getSharedWith = useCallback(
    async (entityId: string): Promise<User[]> => {
      if (!userData) {
        return [];
      }
      try {
        const shareRequests =
          kind === "list"
            ? await FirestoreService.getShareRequestsByListId(entityId)
            : await FirestoreService.getShareRequestsByRankingId(entityId);
        const relevantRequests = shareRequests.filter(
          (req) =>
            req.fromUserId === userData.id &&
            (req.status === "accepted" || req.status === "pending")
        );
        const recipientIds = new Set(
          relevantRequests.map((req) => req.toUserId)
        );
        return allUsers.filter((user) => recipientIds.has(user.id));
      } catch (error) {
        ErrorHandler.handle(error, `Get Share Requests for ${entityLabelLower}`);
        return [];
      }
    },
    [kind, userData, allUsers, entityLabelLower]
  );

  return useMemo(
    () => ({ create, rename, remove, togglePin, removeShared, getSharedWith }),
    [create, rename, remove, togglePin, removeShared, getSharedWith]
  );
}
