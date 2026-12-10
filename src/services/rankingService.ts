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
import { listItemMatchesItem, type ListItemMetadata } from "../state/list";
import type { Ranking } from "../state/ranking";
import { ErrorHandler } from "../utils/errorHandler";
import {
  convertDatesToTimestamps,
  removeUndefinedValues,
  updateDocument,
  timestampToDate,
} from "./itemService";
import { subscribeToBatchedIds } from "./listenerBatch";

// ============================================================================
// RANKING SERVICE
// ============================================================================

/**
 * Service for managing rankings
 */
export class RankingService {
  /**
   * Gets all rankings for a user (with optional filters)
   */
  static async getRankings(
    userId: string,
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
  ): Promise<Ranking[]> {
    try {
      const baseQuery = query(
        collection(db, DbTable.RANKINGS),
        where("userId", "==", userId),
        where("deleted", "==", false),
        ...queryConstraints
      );

      const querySnapshot = await getDocs(baseQuery);
      const rankings: Ranking[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        rankings.push({
          id: doc.id,
          ...data,
          createdAt: timestampToDate(data.createdAt),
          updatedAt: timestampToDate(data.updatedAt),
        } as Ranking);
      });

      return rankings;
    } catch (error) {
      ErrorHandler.handle(error, "Get Rankings");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for all rankings for a user
   * @param userId ID of the user
   * @param callback Callback function that receives the rankings array
   * @param acceptedShareRequests Optional array of accepted share requests for shared ranking merging
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToRankings(
    userId: string,
    callback: (rankings: Ranking[]) => void,
    acceptedShareRequests?: import("../state/share-request").ShareRequest[]
  ): Unsubscribe {
    try {
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("userId", "==", userId),
        where("deleted", "==", false)
      );

      let ownedRankings: Ranking[] = [];
      const sharedRankingsMap = new Map<string, Ranking>();
      const sharedRankingUnsubscribes: Unsubscribe[] = [];

      const mergeAndCallback = () => {
        const ownedRankingIds = new Set<string>();
        ownedRankings.forEach((ranking) => {
          ownedRankingIds.add(ranking.id);
        });

        const sharedRankings = Array.from(sharedRankingsMap.values()).filter(
          (ranking) => !ownedRankingIds.has(ranking.id)
        );

        const allRankings = [...ownedRankings, ...sharedRankings];
        callback(allRankings);
      };

      const unsubscribeOwned = onSnapshot(
        rankingsQuery,
        (querySnapshot) => {
          ownedRankings = querySnapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
            } as Ranking;
          });

          mergeAndCallback();
        },
        (error) => {
          ErrorHandler.handle(error, "Owned Rankings Snapshot");
          ownedRankings = [];
          mergeAndCallback();
        }
      );

      if (acceptedShareRequests && acceptedShareRequests.length > 0) {
        const sharedRankingIds = new Set<string>();
        acceptedShareRequests.forEach((req) => {
          if (req.status === "accepted" && req.rankingId) {
            sharedRankingIds.add(req.rankingId);
          }
        });

        if (sharedRankingIds.size > 0) {
          const unsubscribeShared = subscribeToBatchedIds(
            DbTable.RANKINGS,
            sharedRankingIds,
            (docs) => {
              for (const docData of docs) {
                const data = docData as unknown as Ranking;
                const rankingId = data.id;
                if (!data.deleted && data.userId !== userId) {
                  const ranking: Ranking = {
                    ...data,
                    createdAt: timestampToDate(data.createdAt),
                    updatedAt: timestampToDate(data.updatedAt),
                  } as Ranking;
                  sharedRankingsMap.set(rankingId, ranking);
                } else {
                  sharedRankingsMap.delete(rankingId);
                }
              }

              mergeAndCallback();
            },
            [where("deleted", "==", false)]
          );
          sharedRankingUnsubscribes.push(unsubscribeShared);
        }
      }

      return () => {
        unsubscribeOwned();
        sharedRankingUnsubscribes.forEach((unsub) => unsub());
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Rankings Listener");
      callback([]);
      return () => {};
    }
  }

  /**
   * Gets a single ranking by ID
   */
  static async getRanking(rankingId: string): Promise<Ranking | null> {
    try {
      const rankings = await getRankingById(rankingId);

      if (rankings && !rankings.deleted) {
        return {
          ...rankings,
          createdAt: timestampToDate(rankings.createdAt),
          updatedAt: timestampToDate(rankings.updatedAt),
        };
      }
      return null;
    } catch (error) {
      ErrorHandler.handle(error, "Get Ranking");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for a single ranking by ID
   * @param rankingId ID of the ranking to listen to
   * @param callback Callback function that receives the ranking or null
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToRanking(
    rankingId: string,
    callback: (ranking: Ranking | null) => void
  ): Unsubscribe {
    try {
      const rankingDocRef = doc(db, DbTable.RANKINGS, rankingId);

      const unsubscribe = onSnapshot(
        rankingDocRef,
        (docSnapshot) => {
          if (docSnapshot.exists()) {
            const data = docSnapshot.data();
            if (!data.deleted) {
              const ranking: Ranking = {
                id: docSnapshot.id,
                ...data,
                createdAt: timestampToDate(data.createdAt),
                updatedAt: timestampToDate(data.updatedAt),
              } as Ranking;
              callback(ranking);
            } else {
              callback(null);
            }
          } else {
            callback(null);
          }
        },
        (error) => {
          ErrorHandler.handle(error, `Ranking Snapshot (${rankingId})`);
          callback(null);
        }
      );

      return unsubscribe;
    } catch (error) {
      ErrorHandler.handle(error, "Setup Ranking Listener");
      callback(null);
      return () => {};
    }
  }

  /**
   * Creates a new ranking
   */
  static async createRanking(
    userId: string,
    rankingData: Omit<
      Ranking,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    >
  ): Promise<Ranking> {
    try {
      const now = new Date();
      const newRanking: Omit<Ranking, "id"> = {
        ...rankingData,
        items: rankingData.items || [],
        userId,
        pinned: rankingData.pinned ?? false,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.RANKINGS));
      const cleanedData = removeUndefinedValues(
        newRanking as Record<string, unknown>
      );
      await setDoc(docRef, convertDatesToTimestamps(cleanedData));

      return {
        id: docRef.id,
        ...newRanking,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create Ranking");
      throw error;
    }
  }

  /**
   * Updates a ranking
   */
  static async updateRanking(
    rankingId: string,
    rankingData: Partial<Ranking>
  ): Promise<void> {
    try {
      const currentRanking = await RankingService.getRanking(rankingId);
      if (!currentRanking) {
        throw new Error("Ranking not found");
      }

      const isParentRanking = !currentRanking.parentRankingId;

      const updateData = {
        ...rankingData,
        updatedAt: new Date(),
      };
      const cleanedData = removeUndefinedValues(
        updateData as Record<string, unknown>
      );
      await updateDocument<Ranking>(
        DbTable.RANKINGS,
        rankingId,
        cleanedData as Partial<Ranking>
      );

      if (
        isParentRanking &&
        (rankingData.items !== undefined ||
          rankingData.unrankedItems !== undefined)
      ) {
        try {
          await RankingService.syncRankingToRecipients(rankingId);
        } catch (error) {
          ErrorHandler.handle(error, "Sync Ranking to Recipients");
        }
      }
    } catch (error) {
      ErrorHandler.handle(error, "Update Ranking");
      throw error;
    }
  }

  /**
   * Deletes a ranking (soft delete)
   */
  static async deleteRanking(rankingId: string): Promise<void> {
    try {
      await updateDocument<Ranking>(DbTable.RANKINGS, rankingId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      ErrorHandler.handle(error, "Delete Ranking");
      throw error;
    }
  }

  /**
   * Adds an item to a ranking's unranked items. Idempotent: does nothing when
   * the item is already present in the ranking's ranked or unranked items
   * (matched by tmdbId, plus seasonNumber for TV series).
   */
  static async addUnrankedItemToRanking(
    rankingId: string,
    itemMetadata: ListItemMetadata
  ): Promise<void> {
    try {
      const currentRanking = await RankingService.getRanking(rankingId);
      if (!currentRanking) {
        throw new Error("Ranking not found");
      }

      const isInRanked = (currentRanking.items || []).some((item) =>
        listItemMatchesItem(item, itemMetadata)
      );
      const isInUnranked = (currentRanking.unrankedItems || []).some((item) =>
        listItemMatchesItem(item, itemMetadata)
      );
      if (isInRanked || isInUnranked) {
        return;
      }

      await RankingService.updateRanking(rankingId, {
        unrankedItems: [...(currentRanking.unrankedItems || []), itemMetadata],
      });
    } catch (error) {
      ErrorHandler.handle(error, "Add Unranked Item to Ranking");
      throw error;
    }
  }

  /**
   * Removes an item from a ranking entirely (both ranked and unranked entries).
   * Idempotent: does nothing when the item is not present. The identity is
   * matched with the same rules as lists: tmdbId, plus seasonNumber for TV
   * series (an undefined season means the whole show).
   */
  static async removeItemFromRanking(
    rankingId: string,
    itemIdentity: {
      tmdbId: number;
      mediaType: "movie" | "tv";
      seasonNumber?: number;
    }
  ): Promise<void> {
    try {
      const currentRanking = await RankingService.getRanking(rankingId);
      if (!currentRanking) {
        throw new Error("Ranking not found");
      }

      const remainingItems = (currentRanking.items || []).filter(
        (item) => !listItemMatchesItem(item, itemIdentity)
      );
      const remainingUnrankedItems = (currentRanking.unrankedItems || []).filter(
        (item) => !listItemMatchesItem(item, itemIdentity)
      );

      // Skip the write (and the recipient sync it triggers) when nothing matched
      if (
        remainingItems.length === (currentRanking.items || []).length &&
        remainingUnrankedItems.length ===
          (currentRanking.unrankedItems || []).length
      ) {
        return;
      }

      await RankingService.updateRanking(rankingId, {
        items: remainingItems,
        unrankedItems: remainingUnrankedItems,
      });
    } catch (error) {
      ErrorHandler.handle(error, "Remove Item from Ranking");
      throw error;
    }
  }

  /**
   * Gets recipient rankings for a parent ranking
   * @param parentRankingId ID of the parent ranking
   * @returns Array of recipient rankings
   */
  static async getRecipientRankings(
    parentRankingId: string
  ): Promise<Ranking[]> {
    try {
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("parentRankingId", "==", parentRankingId),
        where("deleted", "==", false)
      );

      const querySnapshot = await getDocs(rankingsQuery);
      const rankings: Ranking[] = [];

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        rankings.push({
          id: doc.id,
          ...data,
          createdAt: timestampToDate(data.createdAt),
          updatedAt: timestampToDate(data.updatedAt),
        } as Ranking);
      });

      return rankings;
    } catch (error) {
      ErrorHandler.handle(error, "Get Recipient Rankings");
      throw error;
    }
  }

  /**
   * Gets a recipient ranking for a specific user (does not create if it doesn't exist)
   * @param userId ID of the recipient user
   * @param parentRankingId ID of the parent ranking
   * @returns The recipient ranking or null if it doesn't exist
   */
  static async getRecipientRanking(
    userId: string,
    parentRankingId: string
  ): Promise<Ranking | null> {
    try {
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("userId", "==", userId),
        where("parentRankingId", "==", parentRankingId),
        where("deleted", "==", false)
      );

      const querySnapshot = await getDocs(rankingsQuery);
      if (querySnapshot.empty) {
        return null;
      }

      const doc = querySnapshot.docs[0];
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: timestampToDate(data.createdAt),
        updatedAt: timestampToDate(data.updatedAt),
      } as Ranking;
    } catch (error) {
      ErrorHandler.handle(error, "Get Recipient Ranking");
      throw error;
    }
  }

  /**
   * Subscribes to recipient rankings for a parent ranking with real-time updates
   * @param parentRankingId ID of the parent ranking
   * @param callback Function to call when recipient rankings change
   * @returns Unsubscribe function
   */
  static subscribeToRecipientRankings(
    parentRankingId: string,
    callback: (rankings: Ranking[]) => void
  ): Unsubscribe {
    try {
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("parentRankingId", "==", parentRankingId),
        where("deleted", "==", false)
      );

      return onSnapshot(
        rankingsQuery,
        (querySnapshot) => {
          const rankings: Ranking[] = [];

          querySnapshot.forEach((doc) => {
            const data = doc.data();
            rankings.push({
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
            } as Ranking);
          });

          callback(rankings);
        },
        (error) => {
          ErrorHandler.handle(error, "Recipient Rankings Snapshot");
          callback([]);
        }
      );
    } catch (error) {
      ErrorHandler.handle(error, "Setup Recipient Rankings Listener");
      callback([]);
      return () => {};
    }
  }

  /**
   * Syncs ranking changes to recipient rankings
   * When items are added/removed from a parent ranking, sync to all recipient rankings
   * @param parentRankingId ID of the parent ranking
   */
  static async syncRankingToRecipients(parentRankingId: string): Promise<void> {
    try {
      const parentRanking = await RankingService.getRanking(parentRankingId);
      if (!parentRanking) {
        return;
      }

      const recipientRankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("parentRankingId", "==", parentRankingId),
        where("deleted", "==", false)
      );
      const recipientRankingsSnapshot = await getDocs(recipientRankingsQuery);

      const updatePromises = recipientRankingsSnapshot.docs.map(async (doc) => {
        const recipientRanking = doc.data() as Ranking;
        const recipientRankingId = doc.id;

        const parentItems = parentRanking.items || [];
        const parentUnrankedItems = parentRanking.unrankedItems || [];

        const recipientItems = recipientRanking.items || [];
        const recipientUnrankedItems = recipientRanking.unrankedItems || [];

        const recipientItemIds = new Set(
          recipientItems.map((item) => item.tmdbId)
        );
        const parentItemIds = new Set(parentItems.map((item) => item.tmdbId));
        const parentUnrankedItemIds = new Set(
          parentUnrankedItems.map((item) => item.tmdbId)
        );

        const updatedRecipientItems = recipientItems.filter(
          (item) =>
            parentItemIds.has(item.tmdbId) ||
            parentUnrankedItemIds.has(item.tmdbId)
        );

        const updatedRecipientUnrankedItems: ListItemMetadata[] = [];

        parentUnrankedItems.forEach((parentItem) => {
          if (!recipientItemIds.has(parentItem.tmdbId)) {
            const existingMetadata = recipientUnrankedItems.find(
              (item) => item.tmdbId === parentItem.tmdbId
            );
            updatedRecipientUnrankedItems.push(existingMetadata || parentItem);
          }
        });

        parentItems.forEach((parentItem) => {
          if (
            !recipientItemIds.has(parentItem.tmdbId) &&
            !updatedRecipientUnrankedItems.some(
              (item) => item.tmdbId === parentItem.tmdbId
            )
          ) {
            const existingMetadata = recipientUnrankedItems.find(
              (item) => item.tmdbId === parentItem.tmdbId
            );
            updatedRecipientUnrankedItems.push(existingMetadata || parentItem);
          }
        });

        await updateDocument<Ranking>(
          DbTable.RANKINGS,
          recipientRankingId,
          {
            items: updatedRecipientItems,
            unrankedItems: updatedRecipientUnrankedItems,
            updatedAt: new Date(),
          }
        );
      });

      await Promise.all(updatePromises);
    } catch (error) {
      ErrorHandler.handle(error, "Sync Ranking to Recipients");
      throw error;
    }
  }

  /**
   * Gets or creates a recipient ranking for a user
   * @param userId ID of the recipient user
   * @param parentRankingId ID of the parent ranking
   * @param parentRanking The parent ranking to base the recipient ranking on
   * @returns The recipient ranking
   */
  static async getOrCreateRecipientRanking(
    userId: string,
    parentRankingId: string,
    parentRanking: Ranking
  ): Promise<Ranking> {
    try {
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("userId", "==", userId),
        where("parentRankingId", "==", parentRankingId),
        where("deleted", "==", false)
      );

      const querySnapshot = await getDocs(rankingsQuery);
      if (!querySnapshot.empty) {
        const doc = querySnapshot.docs[0];
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: timestampToDate(data.createdAt),
          updatedAt: timestampToDate(data.updatedAt),
        } as Ranking;
      }

      const now = new Date();
      const recipientRanking: Omit<Ranking, "id"> = {
        userId,
        name: parentRanking.name,
        items: [],
        unrankedItems: [
          ...parentRanking.items,
          ...(parentRanking.unrankedItems || []),
        ],
        parentRankingId,
        pinned: false,
        listId: parentRanking.listId,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.RANKINGS));
      const cleanedData = removeUndefinedValues(
        recipientRanking as Record<string, unknown>
      );
      await setDoc(docRef, convertDatesToTimestamps(cleanedData));

      return {
        id: docRef.id,
        ...recipientRanking,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Get Or Create Recipient Ranking");
      throw error;
    }
  }

  /**
   * Syncs collection changes to linked rankings
   * When an item is added to a collection, add it to linked rankings' unranked items
   * When an item is removed from a collection, remove it from linked rankings' unranked items only
   * Also syncs to recipient rankings if the parent ranking is shared
   */
  static async syncCollectionToRankings(
    listId: string,
    addedItemMetadata?: ListItemMetadata,
    removedItemMetadata?: ListItemMetadata
  ): Promise<void> {
    try {
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("listId", "==", listId),
        where("deleted", "==", false)
      );

      const rankingsSnapshot = await getDocs(rankingsQuery);
      const parentRankingIds: string[] = [];

      const updatePromises = rankingsSnapshot.docs.map(async (doc) => {
        const ranking = doc.data() as Ranking;
        const rankingId = doc.id;

        if (!ranking.parentRankingId) {
          parentRankingIds.push(rankingId);
        }

        let updatedUnrankedItems = [...(ranking.unrankedItems || [])];

        if (addedItemMetadata !== undefined) {
          const isInRanked = ranking.items.some((item) => {
            if (item.tmdbId !== addedItemMetadata.tmdbId) return false;
            if (addedItemMetadata.mediaType === "movie") return true;
            return item.seasonNumber === addedItemMetadata.seasonNumber;
          });

          const isInUnranked = updatedUnrankedItems.some((item) => {
            if (item.tmdbId !== addedItemMetadata.tmdbId) return false;
            if (addedItemMetadata.mediaType === "movie") return true;
            return item.seasonNumber === addedItemMetadata.seasonNumber;
          });

          if (!isInRanked && !isInUnranked) {
            updatedUnrankedItems.push(addedItemMetadata);
          }
        }

        if (removedItemMetadata !== undefined) {
          updatedUnrankedItems = updatedUnrankedItems.filter((item) => {
            if (item.tmdbId !== removedItemMetadata.tmdbId) return true;
            if (removedItemMetadata.mediaType === "movie") return false;

            const itemSeason = item.seasonNumber;
            const removedSeason = removedItemMetadata.seasonNumber;

            if (itemSeason === undefined && removedSeason === undefined) return false;
            if (itemSeason === undefined || removedSeason === undefined) return true;
            return itemSeason !== removedSeason;
          });
        }

        if (
          JSON.stringify(updatedUnrankedItems.map((i) => i.tmdbId).sort()) !==
          JSON.stringify(
            (ranking.unrankedItems || []).map((i) => i.tmdbId).sort()
          )
        ) {
          await updateDocument<Ranking>(DbTable.RANKINGS, rankingId, {
            unrankedItems: updatedUnrankedItems,
            updatedAt: new Date(),
          });
        }
      });

      await Promise.all(updatePromises);

      if (parentRankingIds.length > 0) {
        const recipientUpdatePromises = parentRankingIds.map(
          async (parentRankingId) => {
            try {
              const recipientRankingsQuery = query(
                collection(db, DbTable.RANKINGS),
                where("parentRankingId", "==", parentRankingId),
                where("deleted", "==", false)
              );
              const recipientRankingsSnapshot = await getDocs(
                recipientRankingsQuery
              );

              const recipientUpdates = recipientRankingsSnapshot.docs.map(
                async (doc) => {
                  const recipientRanking = doc.data() as Ranking;
                  const recipientRankingId = doc.id;

                  let updatedUnrankedItems = [
                    ...(recipientRanking.unrankedItems || []),
                  ];

                  if (addedItemMetadata !== undefined) {
                    const isInRanked = recipientRanking.items.some((item) => {
                      if (item.tmdbId !== addedItemMetadata.tmdbId) return false;
                      if (addedItemMetadata.mediaType === "movie") return true;
                      return item.seasonNumber === addedItemMetadata.seasonNumber;
                    });

                    const isInUnranked = updatedUnrankedItems.some((item) => {
                      if (item.tmdbId !== addedItemMetadata.tmdbId) return false;
                      if (addedItemMetadata.mediaType === "movie") return true;
                      return item.seasonNumber === addedItemMetadata.seasonNumber;
                    });

                    if (!isInRanked && !isInUnranked) {
                      updatedUnrankedItems.push(addedItemMetadata);
                    }
                  }

                  if (removedItemMetadata !== undefined) {
                    updatedUnrankedItems = updatedUnrankedItems.filter(
                      (item) => {
                        if (item.tmdbId !== removedItemMetadata.tmdbId) return true;
                        if (removedItemMetadata.mediaType === "movie") return false;

                        const itemSeason = item.seasonNumber;
                        const removedSeason = removedItemMetadata.seasonNumber;

                        if (itemSeason === undefined && removedSeason === undefined) return false;
                        if (itemSeason === undefined || removedSeason === undefined) return true;
                        return itemSeason !== removedSeason;
                      }
                    );
                  }

                  if (
                    JSON.stringify(
                      updatedUnrankedItems.map((i) => i.tmdbId).sort()
                    ) !==
                    JSON.stringify(
                      (recipientRanking.unrankedItems || [])
                        .map((i) => i.tmdbId)
                        .sort()
                    )
                  ) {
                    await updateDocument<Ranking>(
                      DbTable.RANKINGS,
                      recipientRankingId,
                      {
                        unrankedItems: updatedUnrankedItems,
                        updatedAt: new Date(),
                      }
                    );
                  }
                }
              );

              await Promise.all(recipientUpdates);
            } catch (error) {
              ErrorHandler.handle(
                error,
                `Sync Collection to Recipient Rankings (${parentRankingId})`
              );
            }
          }
        );

        await Promise.all(recipientUpdatePromises);
      }
    } catch (error) {
      ErrorHandler.handle(error, "Sync Collection to Rankings");
    }
  }
}

/**
 * Helper to get a single ranking document by ID
 */
async function getRankingById(rankingId: string): Promise<Ranking | null> {
  const { getDoc, doc } = await import("firebase/firestore");
  const docSnap = await getDoc(doc(db, DbTable.RANKINGS, rankingId));
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() } as unknown as Ranking;
  }
  return null;
}
