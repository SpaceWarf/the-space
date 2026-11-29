import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { DbTable } from "../state/db";
import type { Ranking } from "../state/ranking";
import type { ShareRequest } from "../state/share-request";
import type { List } from "../state/list";
import { ErrorHandler } from "../utils/errorHandler";
import { FriendService } from "./userService";
import {
  convertDatesToTimestamps,
  getCollection,
  removeUndefinedValues,
  updateDocument,
  timestampToDate,
} from "./itemService";
import { RankingService } from "./rankingService";
import { subscribeToBatchedIds } from "./listenerBatch";

// ============================================================================
// LIST SERVICE
// ============================================================================

/**
 * Service for managing lists (collections)
 */
export class ListService {
  /**
   * Gets all lists for a user (with optional filters)
   */
  static async getLists(
    userId: string,
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
  ): Promise<List[]> {
    try {
      const baseQuery = query(
        collection(db, DbTable.LISTS),
        where("userId", "==", userId),
        where("deleted", "==", false),
        ...queryConstraints
      );

      const querySnapshot = await getDocs(baseQuery);
      const lists: List[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        lists.push({
          id: doc.id,
          ...data,
          createdAt: timestampToDate(data.createdAt),
          updatedAt: timestampToDate(data.updatedAt),
        } as List);
      });

      return lists;
    } catch (error) {
      ErrorHandler.handle(error, "Get Lists");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for all lists for a user
   * @param userId ID of the user
   * @param callback Callback function that receives the lists array
   * @param acceptedShareRequests Optional array of accepted share requests for shared list merging
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToLists(
    userId: string,
    callback: (lists: List[]) => void,
    acceptedShareRequests?: ShareRequest[]
  ): Unsubscribe {
    try {
      const listsQuery = query(
        collection(db, DbTable.LISTS),
        where("userId", "==", userId),
        where("deleted", "==", false)
      );

      let ownedLists: List[] = [];
      const sharedListsMap = new Map<string, List>();
      const sharedListUnsubscribes: Unsubscribe[] = [];

      const mergeAndCallback = () => {
        const ownedListIds = new Set<string>();
        ownedLists.forEach((list) => {
          ownedListIds.add(list.id);
        });

        const sharedLists = Array.from(sharedListsMap.values()).filter(
          (list) => !ownedListIds.has(list.id)
        );

        const allLists = [...ownedLists, ...sharedLists];
        callback(allLists);
      };

      const unsubscribeOwned = onSnapshot(
        listsQuery,
        (querySnapshot) => {
          ownedLists = querySnapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
            } as List;
          });

          mergeAndCallback();
        },
        (error) => {
          ErrorHandler.handle(error, "Owned Lists Snapshot");
          ownedLists = [];
          mergeAndCallback();
        }
      );

      if (acceptedShareRequests && acceptedShareRequests.length > 0) {
        const sharedListIds = new Set<string>();
        acceptedShareRequests.forEach((req) => {
          if (req.status === "accepted" && req.listId) {
            sharedListIds.add(req.listId);
          }
        });

        if (sharedListIds.size > 0) {
          const unsubscribeShared = subscribeToBatchedIds(
            DbTable.LISTS,
            sharedListIds,
            (docs) => {
              // Merge batch results into sharedListsMap
              // First, remove any previously tracked IDs that no longer appear
              for (const listId of sharedListIds) {
                if (!sharedListsMap.has(listId)) {
                  // Will be populated below if exists
                }
              }

              // Process each document from the batch
              for (const docData of docs) {
                const data = docData as unknown as List;
                const listId = data.id;
                if (!data.deleted && data.userId !== userId) {
                  const list: List = {
                    ...data,
                    createdAt: timestampToDate(data.createdAt),
                    updatedAt: timestampToDate(data.updatedAt),
                  } as List;
                  sharedListsMap.set(listId, list);
                } else {
                  sharedListsMap.delete(listId);
                }
              }

              mergeAndCallback();
            },
            [where("deleted", "==", false)]
          );
          sharedListUnsubscribes.push(unsubscribeShared);
        }
      }

      return () => {
        unsubscribeOwned();
        sharedListUnsubscribes.forEach((unsub) => unsub());
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Lists Listener");
      callback([]);
      return () => {};
    }
  }

  /**
   * Gets a single list by ID
   */
  static async getList(listId: string): Promise<List | null> {
    try {
      const listData = await getCollection<List>(DbTable.LISTS, where("__name__", "==", listId));

      if (listData.length > 0) {
        const list = listData[0];
        if (!list.deleted) {
          return {
            ...list,
            createdAt: timestampToDate(list.createdAt),
            updatedAt: timestampToDate(list.updatedAt),
          };
        }
      }
      return null;
    } catch (error) {
      ErrorHandler.handle(error, "Get List");
      throw error;
    }
  }

  /**
   * Creates a new list
   */
  static async createList(
    userId: string,
    listData: Omit<
      List,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    >
  ): Promise<List> {
    try {
      const now = new Date();
      const newList: Omit<List, "id"> = {
        ...listData,
        userId,
        pinned: listData.pinned ?? false,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.LISTS));
      const cleanedData = removeUndefinedValues(
        newList as Record<string, unknown>
      );
      const convertedData = convertDatesToTimestamps(cleanedData);
      await setDoc(docRef, convertedData);

      return {
        id: docRef.id,
        ...newList,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create List");
      throw error;
    }
  }

  /**
   * Updates a list
   */
  static async updateList(
    listId: string,
    listData: Partial<List>
  ): Promise<void> {
    try {
      const updateData = {
        ...listData,
        updatedAt: new Date(),
      };
      const cleanedData = removeUndefinedValues(
        updateData as Record<string, unknown>
      );
      await updateDocument<List>(
        DbTable.LISTS,
        listId,
        cleanedData as Partial<List>
      );
    } catch (error) {
      ErrorHandler.handle(error, "Update List");
      throw error;
    }
  }

  /**
   * Deletes a list (soft delete)
   * Also marks all related share requests as deleted and removes shared items from recipients' libraries
   */
  static async deleteList(listId: string): Promise<void> {
    try {
      await updateDocument<List>(DbTable.LISTS, listId, {
        deleted: true,
        updatedAt: new Date(),
      });

      const shareRequests = await ShareService.getShareRequestsByListId(listId);

      for (const shareRequest of shareRequests) {
        await deleteShareRequest(shareRequest.id);
      }
    } catch (error) {
      ErrorHandler.handle(error, "Delete List");
      throw error;
    }
  }
}

// ============================================================================
// SHARE SERVICE
// ============================================================================

/**
 * Service for managing share requests between users
 */
export class ShareService {
  /**
   * Creates a share request
   * @param listId ID of the list being shared (optional if rankingId is provided)
   * @param rankingId ID of the ranking being shared (optional if listId is provided)
   * @param fromUserId ID of the user sending the request
   * @param toUserId ID of the user receiving the request
   * @returns The created share request
   */
  static async createShareRequest(
    listId: string | undefined,
    rankingId: string | undefined,
    fromUserId: string,
    toUserId: string
  ): Promise<ShareRequest> {
    try {
      const friendship = await FriendService.getFriendship(fromUserId, toUserId);
      if (!friendship) {
        throw new Error("Users must be friends to share collections");
      }

      if (!listId && !rankingId) {
        throw new Error("Either listId or rankingId must be provided");
      }
      if (listId && rankingId) {
        throw new Error("Cannot provide both listId and rankingId");
      }

      if (listId) {
        const list = await ListService.getList(listId);
        if (!list) {
          throw new Error("List not found");
        }
        if (list.userId !== fromUserId) {
          throw new Error("User does not own this list");
        }
      } else if (rankingId) {
        const ranking = await RankingService.getRanking(rankingId);
        if (!ranking) {
          throw new Error("Ranking not found");
        }
        if (ranking.userId !== fromUserId) {
          throw new Error("User does not own this ranking");
        }
      }

      const existingRequest = await ShareService.getShareRequest(
        listId,
        rankingId,
        fromUserId,
        toUserId
      );
      if (
        existingRequest &&
        (existingRequest.status === "pending" ||
          existingRequest.status === "accepted")
      ) {
        throw new Error("Collection is already shared with this user");
      }

      const now = new Date();
      const requestData: Omit<ShareRequest, "id"> = {
        fromUserId,
        toUserId,
        status: "pending",
        listId,
        rankingId,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.SHARE_REQUESTS));
      const cleanedData = removeUndefinedValues(
        requestData as Record<string, unknown>
      );
      await setDoc(docRef, convertDatesToTimestamps(cleanedData));

      return {
        id: docRef.id,
        ...requestData,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create Share Request");
      throw error;
    }
  }

  /**
   * Gets a share request for a specific list or ranking between two users
   * @param listId ID of the list (optional if rankingId is provided)
   * @param rankingId ID of the ranking (optional if listId is provided)
   * @param fromUserId ID of the user who sent the request
   * @param toUserId ID of the user who received the request
   * @returns The share request if it exists, null otherwise
   */
  static async getShareRequest(
    listId: string | undefined,
    rankingId: string | undefined,
    fromUserId: string,
    toUserId: string
  ): Promise<ShareRequest | null> {
    try {
      const constraints: import("firebase/firestore").QueryConstraint[] = [
        where("fromUserId", "==", fromUserId),
        where("toUserId", "==", toUserId),
        where("deleted", "==", false),
      ];

      if (listId) {
        constraints.push(where("listId", "==", listId));
      } else if (rankingId) {
        constraints.push(where("rankingId", "==", rankingId));
      } else {
        throw new Error("Either listId or rankingId must be provided");
      }

      const requests = await getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        ...constraints
      );

      if (requests.length === 0) {
        return null;
      }

      const request = requests[0];
      return {
        ...request,
        createdAt:
          request.createdAt instanceof Date
            ? request.createdAt
            : (request.createdAt as unknown as { toDate: () => Date }).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (request.updatedAt as unknown as { toDate: () => Date }).toDate(),
      };
    } catch (error) {
      ErrorHandler.handle(error, "Get Share Request");
      throw error;
    }
  }

  /**
   * Accepts a share request
   * @param shareRequestId ID of the share request
   */
  static async acceptShareRequest(shareRequestId: string): Promise<void> {
    try {
      const shareRequest = await getShareRequestById(shareRequestId);

      if (!shareRequest) {
        throw new Error("Share request not found");
      }

      if (shareRequest.status !== "pending") {
        throw new Error("Share request is not pending");
      }

      await updateDocument<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        shareRequestId,
        {
          status: "accepted",
          updatedAt: new Date(),
        }
      );

      if (shareRequest.rankingId && shareRequest.toUserId) {
        try {
          const parentRanking = await RankingService.getRanking(shareRequest.rankingId);
          if (parentRanking) {
            const existingRecipientRanking = await RankingService.getRecipientRanking(
              shareRequest.toUserId,
              shareRequest.rankingId
            );

            if (!existingRecipientRanking) {
              await RankingService.getOrCreateRecipientRanking(
                shareRequest.toUserId,
                shareRequest.rankingId,
                parentRanking
              );
            }
          }
        } catch (error) {
          ErrorHandler.handle(error, "Create Recipient Ranking on Accept");
        }
      }
    } catch (error) {
      ErrorHandler.handle(error, "Accept Share Request");
      throw error;
    }
  }

  /**
   * Denies a share request
   * @param shareRequestId ID of the share request
   */
  static async denyShareRequest(shareRequestId: string): Promise<void> {
    try {
      const shareRequest = await getShareRequestById(shareRequestId);

      if (!shareRequest) {
        throw new Error("Share request not found");
      }

      if (shareRequest.status !== "pending") {
        throw new Error("Share request is not pending");
      }

      await updateDocument<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        shareRequestId,
        {
          status: "denied",
          updatedAt: new Date(),
        }
      );
    } catch (error) {
      ErrorHandler.handle(error, "Deny Share Request");
      throw error;
    }
  }

  /**
   * Unshares a collection or ranking (deletes the share request)
   * @param listId ID of the list (optional if rankingId is provided)
   * @param rankingId ID of the ranking (optional if listId is provided)
   * @param fromUserId ID of the user who shared the list/ranking
   * @param toUserId ID of the user who received the shared list/ranking
   */
  static async unshareCollection(
    listId: string | undefined,
    rankingId: string | undefined,
    fromUserId: string,
    toUserId: string
  ): Promise<void> {
    try {
      const constraints: import("firebase/firestore").QueryConstraint[] = [
        where("fromUserId", "==", fromUserId),
        where("toUserId", "==", toUserId),
        where("deleted", "==", false),
      ];

      if (listId) {
        constraints.push(where("listId", "==", listId));
      } else if (rankingId) {
        constraints.push(where("rankingId", "==", rankingId));
      } else {
        throw new Error("Either listId or rankingId must be provided");
      }

      const shareRequestsQuery = query(
        collection(db, DbTable.SHARE_REQUESTS),
        ...constraints
      );
      const shareRequestsSnapshot = await getDocs(shareRequestsQuery);

      if (shareRequestsSnapshot.empty) {
        throw new Error("Share request not found");
      }

      const hasAcceptedRequest = shareRequestsSnapshot.docs.some(
        (doc) => doc.data().status === "accepted"
      );

      if (rankingId && hasAcceptedRequest) {
        try {
          const recipientRankingsQuery = query(
            collection(db, DbTable.RANKINGS),
            where("parentRankingId", "==", rankingId),
            where("userId", "==", toUserId),
            where("deleted", "==", false)
          );
          const recipientRankingsSnapshot = await getDocs(
            recipientRankingsQuery
          );

          const deletePromises = recipientRankingsSnapshot.docs.map(
            (docSnapshot) =>
              updateDocument<Ranking>(DbTable.RANKINGS, docSnapshot.id, {
                deleted: true,
                updatedAt: new Date(),
              })
          );
          await Promise.all(deletePromises);
        } catch (error) {
          ErrorHandler.handle(error, "Delete Recipient Ranking");
        }
      }

      const deletePromises = shareRequestsSnapshot.docs.map((docSnapshot) =>
        deleteShareRequest(docSnapshot.id)
      );
      await Promise.all(deletePromises);
    } catch (error) {
      ErrorHandler.handle(error, "Unshare Collection");
      throw error;
    }
  }

  /**
   * Gets all share requests for a user (where user is recipient)
   * @param userId ID of the user
   * @returns Array of share requests
   */
  static async getShareRequestsForUser(
    userId: string
  ): Promise<ShareRequest[]> {
    try {
      const requests = await getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        where("toUserId", "==", userId),
        where("status", "==", "pending"),
        where("deleted", "==", false)
      );

      return requests.map((request) => ({
        ...request,
        createdAt:
          request.createdAt instanceof Date
            ? request.createdAt
            : (request.createdAt as unknown as { toDate: () => Date }).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (request.updatedAt as unknown as { toDate: () => Date }).toDate(),
      }));
    } catch (error) {
      ErrorHandler.handle(error, "Get Share Requests for User");
      throw error;
    }
  }

  /**
   * Gets all accepted share requests for a user (where user is recipient)
   * @param userId ID of the user
   * @returns Array of accepted share requests
   */
  static async getAcceptedShareRequests(
    userId: string
  ): Promise<ShareRequest[]> {
    try {
      const requests = await getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        where("toUserId", "==", userId),
        where("status", "==", "accepted"),
        where("deleted", "==", false)
      );

      return requests.map((request) => ({
        ...request,
        createdAt:
          request.createdAt instanceof Date
            ? request.createdAt
            : (request.createdAt as unknown as { toDate: () => Date }).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (request.updatedAt as unknown as { toDate: () => Date }).toDate(),
      }));
    } catch (error) {
      ErrorHandler.handle(error, "Get Accepted Share Requests");
      throw error;
    }
  }

  /**
   * Gets all share requests for a specific list
   * @param listId ID of the list
   * @returns Array of share requests
   */
  static async getShareRequestsByListId(
    listId: string
  ): Promise<ShareRequest[]> {
    try {
      const requests = await getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        where("listId", "==", listId),
        where("deleted", "==", false)
      );

      return requests.map((request) => ({
        ...request,
        createdAt:
          request.createdAt instanceof Date
            ? request.createdAt
            : (request.createdAt as unknown as { toDate: () => Date }).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (request.updatedAt as unknown as { toDate: () => Date }).toDate(),
      }));
    } catch (error) {
      ErrorHandler.handle(error, "Get Share Requests by List ID");
      throw error;
    }
  }

  /**
   * Gets all share requests for a ranking (where current user is owner)
   * @param rankingId ID of the ranking
   * @returns Array of share requests
   */
  static async getShareRequestsByRankingId(
    rankingId: string
  ): Promise<ShareRequest[]> {
    try {
      const requests = await getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        where("rankingId", "==", rankingId),
        where("deleted", "==", false)
      );

      return requests.map((request) => ({
        ...request,
        createdAt:
          request.createdAt instanceof Date
            ? request.createdAt
            : (request.createdAt as unknown as { toDate: () => Date }).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (request.updatedAt as unknown as { toDate: () => Date }).toDate(),
      }));
    } catch (error) {
      ErrorHandler.handle(error, "Get Share Requests by Ranking ID");
      throw error;
    }
  }

  /**
   * Subscribes to all share requests for a user (where user is recipient)
   * Returns all share requests (pending, accepted, denied) - filter by status in app code
   * @param userId ID of the user
   * @param callback Callback function that receives the share requests
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToShareRequests(
    userId: string,
    callback: (shareRequests: ShareRequest[]) => void
  ): Unsubscribe {
    try {
      const recipientQuery = query(
        collection(db, DbTable.SHARE_REQUESTS),
        where("toUserId", "==", userId),
        where("deleted", "==", false)
      );

      const senderQuery = query(
        collection(db, DbTable.SHARE_REQUESTS),
        where("fromUserId", "==", userId),
        where("deleted", "==", false)
      );

      let recipientUnsubscribe: Unsubscribe | null = null;
      let senderUnsubscribe: Unsubscribe | null = null;
      const allShareRequests = new Map<string, ShareRequest>();
      const recipientRequestIds = new Set<string>();
      const senderRequestIds = new Set<string>();

      const mergeAndCallback = () => {
        callback(Array.from(allShareRequests.values()));
      };

      recipientUnsubscribe = onSnapshot(
        recipientQuery,
        (querySnapshot) => {
          const currentRecipientIds = new Set<string>();
          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const shareRequest = {
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
            } as ShareRequest;
            allShareRequests.set(doc.id, shareRequest);
            currentRecipientIds.add(doc.id);
          });

          recipientRequestIds.forEach((id) => {
            if (!currentRecipientIds.has(id) && !senderRequestIds.has(id)) {
              allShareRequests.delete(id);
            }
          });
          recipientRequestIds.clear();
          currentRecipientIds.forEach((id) => recipientRequestIds.add(id));

          mergeAndCallback();
        },
        (error) => {
          ErrorHandler.handle(error, "Share Requests Snapshot (Recipient)");
          callback([]);
        }
      );

      senderUnsubscribe = onSnapshot(
        senderQuery,
        (querySnapshot) => {
          const currentSenderIds = new Set<string>();
          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const shareRequest = {
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
            } as ShareRequest;
            allShareRequests.set(doc.id, shareRequest);
            currentSenderIds.add(doc.id);
          });

          senderRequestIds.forEach((id) => {
            if (!currentSenderIds.has(id) && !recipientRequestIds.has(id)) {
              allShareRequests.delete(id);
            }
          });
          senderRequestIds.clear();
          currentSenderIds.forEach((id) => senderRequestIds.add(id));

          mergeAndCallback();
        },
        (error) => {
          ErrorHandler.handle(error, "Share Requests Snapshot (Sender)");
          callback([]);
        }
      );

      return () => {
        if (recipientUnsubscribe) recipientUnsubscribe();
        if (senderUnsubscribe) senderUnsubscribe();
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Share Requests Listener");
      callback([]);
      return () => {};
    }
  }
}

/**
 * Helper to get a share request document by ID
 */
async function getShareRequestById(shareRequestId: string): Promise<ShareRequest | null> {
  const { getDoc, doc } = await import("firebase/firestore");
  const docSnap = await getDoc(doc(db, DbTable.SHARE_REQUESTS, shareRequestId));
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() } as unknown as ShareRequest;
  }
  return null;
}

/**
 * Helper to delete a share request document by ID
 */
async function deleteShareRequest(shareRequestId: string): Promise<void> {
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, DbTable.SHARE_REQUESTS, shareRequestId));
}
