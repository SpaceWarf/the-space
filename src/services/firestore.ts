import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type QueryConstraint,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { DbTable } from "../state/db";
import type { FriendRequest } from "../state/friend-request";
import type { Friendship } from "../state/friendship";
import type { Item } from "../state/item";
import type { List } from "../state/list";
import type { Ranking } from "../state/ranking";
import type { User } from "../state/user";
import { generateFollowCode } from "../utils/codeGenerator";

/**
 * Firestore service for accessing database operations
 * Provides type-safe functions for Firestore interactions
 */
export class FirestoreService {
  /**
   * Converts a Date object to Firestore Timestamp
   * @param date Date object to convert
   * @returns Firestore Timestamp
   */
  private static toFirestoreTimestamp(date: Date): Timestamp {
    return Timestamp.fromDate(date);
  }

  /**
   * Converts dates in an object to Firestore Timestamps
   * Recursively processes the object to convert all Date objects
   */
  private static convertDatesToTimestamps<T extends Record<string, unknown>>(
    data: T
  ): Record<string, unknown> {
    const converted: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(data)) {
      if (value instanceof Date) {
        converted[key] = this.toFirestoreTimestamp(value);
      } else if (Array.isArray(value)) {
        // Handle arrays - convert dates in array items
        converted[key] = value.map((item) => {
          if (item instanceof Date) {
            return this.toFirestoreTimestamp(item);
          }
          if (item && typeof item === "object") {
            return this.convertDatesToTimestamps(
              item as Record<string, unknown>
            );
          }
          return item;
        });
      } else if (value && typeof value === "object") {
        // Recursively convert nested objects
        converted[key] = this.convertDatesToTimestamps(
          value as Record<string, unknown>
        );
      } else {
        converted[key] = value;
      }
    }

    return converted;
  }
  /**
   * Gets a single document by ID from a collection
   */
  static async getDocument<T extends DocumentData>(
    collectionName: string,
    documentId: string
  ): Promise<T | null> {
    try {
      const docRef = doc(db, collectionName, documentId);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as unknown as T;
      }
      return null;
    } catch (error) {
      console.error(`Error getting document from ${collectionName}:`, error);
      throw error;
    }
  }

  /**
   * Gets all documents from a collection
   */
  static async getCollection<T extends DocumentData>(
    collectionName: string,
    ...queryConstraints: QueryConstraint[]
  ): Promise<T[]> {
    try {
      const collectionRef = collection(db, collectionName);
      const q = queryConstraints.length
        ? query(collectionRef, ...queryConstraints)
        : query(collectionRef);
      const querySnapshot = await getDocs(q);

      return querySnapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() } as unknown as T)
      );
    } catch (error) {
      console.error(`Error getting collection ${collectionName}:`, error);
      throw error;
    }
  }

  /**
   * Creates or updates a document in a collection
   */
  static async setDocument<T extends DocumentData>(
    collectionName: string,
    documentId: string,
    data: Partial<T>
  ): Promise<void> {
    try {
      const docRef = doc(db, collectionName, documentId);
      // Convert all Date objects to Firestore Timestamps
      const convertedData = this.convertDatesToTimestamps(
        data as Record<string, unknown>
      );
      await setDoc(docRef, convertedData, { merge: true });
    } catch (error) {
      console.error(`Error setting document in ${collectionName}:`, error);
      throw error;
    }
  }

  /**
   * Updates a document in a collection
   */
  static async updateDocument<T extends DocumentData>(
    collectionName: string,
    documentId: string,
    data: Partial<T>
  ): Promise<void> {
    try {
      const docRef = doc(db, collectionName, documentId);
      // Convert all Date objects to Firestore Timestamps
      const convertedData = this.convertDatesToTimestamps(
        data as Record<string, unknown>
      );
      await updateDoc(docRef, convertedData as DocumentData);
    } catch (error) {
      console.error(`Error updating document in ${collectionName}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // USER-SPECIFIC METHODS
  // ============================================================================

  /**
   * Gets user data from Firestore by user ID
   */
  static async getUser(userId: string): Promise<User | null> {
    try {
      const userData = await this.getDocument<User>(DbTable.USERS, userId);

      if (userData) {
        // Convert Firestore timestamps to Date objects
        return {
          ...userData,
          createdAt:
            userData.createdAt instanceof Date
              ? userData.createdAt
              : (
                  userData.createdAt as unknown as { toDate: () => Date }
                ).toDate(),
          updatedAt:
            userData.updatedAt instanceof Date
              ? userData.updatedAt
              : (
                  userData.updatedAt as unknown as { toDate: () => Date }
                ).toDate(),
        };
      }
      return null;
    } catch (error) {
      console.error("Error getting user:", error);
      throw error;
    }
  }

  /**
   * Creates or updates user data in Firestore
   */
  static async setUser(userId: string, userData: Partial<User>): Promise<void> {
    try {
      await this.setDocument<User>(DbTable.USERS, userId, {
        ...userData,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Error setting user:", error);
      throw error;
    }
  }

  /**
   * Gets all users (with optional filters)
   */
  static async getUsers(
    ...queryConstraints: QueryConstraint[]
  ): Promise<User[]> {
    try {
      return await this.getCollection<User>(DbTable.USERS, ...queryConstraints);
    } catch (error) {
      console.error("Error getting users:", error);
      throw error;
    }
  }

  /**
   * Gets users by a specific field
   */
  static async getUsersByField(
    field: keyof User,
    value: unknown
  ): Promise<User[]> {
    try {
      return await this.getUsers(where(field as string, "==", value));
    } catch (error) {
      console.error("Error getting users by field:", error);
      throw error;
    }
  }

  /**
   * Validates that a friend code is unique across all non-deleted users
   * @param code The friend code to validate
   * @returns true if the code is unique, false otherwise
   */
  static async isFriendCodeUnique(code: string): Promise<boolean> {
    try {
      const existingUsers = await this.getUsersByField("code", code);
      // Filter out deleted users - only check against active users
      const activeUsersWithCode = existingUsers.filter((user) => !user.deleted);
      return activeUsersWithCode.length === 0;
    } catch (error) {
      console.error("Error validating friend code uniqueness:", error);
      throw error;
    }
  }

  /**
   * Generates a unique follow code that doesn't exist in the database
   * Validates uniqueness by checking against all non-deleted users
   * @param maxRetries Maximum number of attempts to generate a unique code
   * @returns A unique follow code
   */
  static async generateUniqueFollowCode(
    maxRetries: number = 10
  ): Promise<string> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const code = generateFollowCode();
      
      // Validate uniqueness using the dedicated method
      const isUnique = await this.isFriendCodeUnique(code);
      if (isUnique) {
        return code;
      }
    }

    throw new Error(
      "Failed to generate unique follow code after maximum retries"
    );
  }

  /**
   * Creates a new user in Firestore with a unique follow code
   * @param userId Firebase authentication user ID
   * @param name Username for the user
   * @param code Optional friend code to use (if not provided, generates a new one)
   * @returns The created user data
   */
  static async createUser(
    userId: string,
    name: string,
    code?: string
  ): Promise<User> {
    try {
      let friendCode: string;
      
      if (code) {
        // Validate that the provided code is unique
        const isUnique = await this.isFriendCodeUnique(code);
        if (!isUnique) {
          throw new Error("The provided friend code is already in use");
        }
        friendCode = code;
      } else {
        // Generate a new unique code
        friendCode = await this.generateUniqueFollowCode();
      }

      const now = new Date();

      const userData: Omit<User, "id"> = {
        name,
        code: friendCode,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      // Use setDoc without merge to ensure this is a new document creation
      const docRef = doc(db, DbTable.USERS, userId);
      await setDoc(docRef, userData);

      return {
        id: userId,
        ...userData,
      };
    } catch (error) {
      console.error("Error creating user:", error);
      throw error;
    }
  }

  // ============================================================================
  // ITEM-SPECIFIC METHODS
  // ============================================================================

  /**
   * Converts Firestore Timestamp to Date object
   */
  private static timestampToDate(timestamp: unknown): Date {
    if (timestamp instanceof Date) {
      return timestamp;
    }
    if (timestamp && typeof timestamp === "object" && "toDate" in timestamp) {
      return (timestamp as { toDate: () => Date }).toDate();
    }
    return new Date();
  }

  /**
   * Gets all items for a user (with optional filters)
   */
  static async getItems(
    userId: string,
    ...queryConstraints: QueryConstraint[]
  ): Promise<Item[]> {
    try {
      const baseQuery = query(
        collection(db, DbTable.ITEMS),
        where("userId", "==", userId),
        where("deleted", "==", false),
        ...queryConstraints
      );
      const querySnapshot = await getDocs(baseQuery);

      return querySnapshot.docs.map((doc) => {
        const data = doc.data();
        const item = { id: doc.id, ...data } as unknown as Item;

        // Convert Firestore timestamps to Date objects
        return {
          ...item,
          createdAt: this.timestampToDate(item.createdAt),
          updatedAt: this.timestampToDate(item.updatedAt),
        };
      });
    } catch (error) {
      console.error("Error getting items:", error);
      throw error;
    }
  }

  /**
   * Gets a single item by ID
   */
  static async getItem(itemId: string): Promise<Item | null> {
    try {
      const itemData = await this.getDocument<Item>(DbTable.ITEMS, itemId);

      if (itemData && !itemData.deleted) {
        // Convert Firestore timestamps to Date objects
        return {
          ...itemData,
          createdAt: this.timestampToDate(itemData.createdAt),
          updatedAt: this.timestampToDate(itemData.updatedAt),
        };
      }
      return null;
    } catch (error) {
      console.error("Error getting item:", error);
      throw error;
    }
  }

  /**
   * Creates a new item in Firestore
   */
  static async createItem(
    userId: string,
    itemData: Omit<
      Item,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    >
  ): Promise<Item> {
    try {
      const now = new Date();
      const fullItemData: Omit<Item, "id"> = {
        ...itemData,
        userId,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.ITEMS));
      await setDoc(docRef, fullItemData);

      return {
        id: docRef.id,
        ...fullItemData,
      };
    } catch (error) {
      console.error("Error creating item:", error);
      throw error;
    }
  }

  /**
   * Updates an item in Firestore
   */
  static async updateItem(
    itemId: string,
    itemData: Partial<Item>
  ): Promise<void> {
    try {
      await this.updateDocument<Item>(DbTable.ITEMS, itemId, {
        ...itemData,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Error updating item:", error);
      throw error;
    }
  }

  /**
   * Deletes an item (soft delete)
   */
  static async deleteItem(itemId: string): Promise<void> {
    try {
      await this.updateDocument<Item>(DbTable.ITEMS, itemId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Error deleting item:", error);
      throw error;
    }
  }

  // ============================================================================
  // LISTS
  // ============================================================================

  /**
   * Gets all lists for a user (with optional filters)
   */
  static async getLists(
    userId: string,
    ...queryConstraints: QueryConstraint[]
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
          createdAt: this.timestampToDate(data.createdAt),
          updatedAt: this.timestampToDate(data.updatedAt),
        } as List);
      });

      return lists;
    } catch (error) {
      console.error("Error getting lists:", error);
      throw error;
    }
  }

  /**
   * Gets a single list by ID
   */
  static async getList(listId: string): Promise<List | null> {
    try {
      const listData = await this.getDocument<List>(DbTable.LISTS, listId);

      if (listData && !listData.deleted) {
        // Convert Firestore timestamps to Date objects
        return {
          ...listData,
          createdAt: this.timestampToDate(listData.createdAt),
          updatedAt: this.timestampToDate(listData.updatedAt),
        };
      }
      return null;
    } catch (error) {
      console.error("Error getting list:", error);
      throw error;
    }
  }

  /**
   * Creates a new list
   */
  static async createList(
    userId: string,
    listData: Omit<List, "id" | "userId" | "createdAt" | "updatedAt" | "deleted">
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
      await setDoc(docRef, this.convertDatesToTimestamps(newList));

      return {
        id: docRef.id,
        ...newList,
      };
    } catch (error) {
      console.error("Error creating list:", error);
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
      await this.updateDocument<List>(DbTable.LISTS, listId, {
        ...listData,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Error updating list:", error);
      throw error;
    }
  }

  /**
   * Deletes a list (soft delete)
   */
  static async deleteList(listId: string): Promise<void> {
    try {
      await this.updateDocument<List>(DbTable.LISTS, listId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Error deleting list:", error);
      throw error;
    }
  }

  // ============================================================================
  // RANKINGS
  // ============================================================================

  /**
   * Gets all rankings for a user (with optional filters)
   */
  static async getRankings(
    userId: string,
    ...queryConstraints: QueryConstraint[]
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
          createdAt: this.timestampToDate(data.createdAt),
          updatedAt: this.timestampToDate(data.updatedAt),
        } as Ranking);
      });

      return rankings;
    } catch (error) {
      console.error("Error getting rankings:", error);
      throw error;
    }
  }

  /**
   * Gets a single ranking by ID
   */
  static async getRanking(rankingId: string): Promise<Ranking | null> {
    try {
      const rankingData = await this.getDocument<Ranking>(
        DbTable.RANKINGS,
        rankingId
      );

      if (rankingData && !rankingData.deleted) {
        return {
          ...rankingData,
          createdAt: this.timestampToDate(rankingData.createdAt),
          updatedAt: this.timestampToDate(rankingData.updatedAt),
        };
      }
      return null;
    } catch (error) {
      console.error("Error getting ranking:", error);
      throw error;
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
        userId,
        pinned: rankingData.pinned ?? false,
        unrankedTmdbIds: rankingData.unrankedTmdbIds ?? [],
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.RANKINGS));
      await setDoc(docRef, this.convertDatesToTimestamps(newRanking));

      return {
        id: docRef.id,
        ...newRanking,
      };
    } catch (error) {
      console.error("Error creating ranking:", error);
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
      await this.updateDocument<Ranking>(DbTable.RANKINGS, rankingId, {
        ...rankingData,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Error updating ranking:", error);
      throw error;
    }
  }

  /**
   * Deletes a ranking (soft delete)
   */
  static async deleteRanking(rankingId: string): Promise<void> {
    try {
      await this.updateDocument<Ranking>(DbTable.RANKINGS, rankingId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Error deleting ranking:", error);
      throw error;
    }
  }

  /**
   * Syncs collection changes to linked rankings
   * When an item is added to a collection, add it to linked rankings' unranked items
   * When an item is removed from a collection, remove it from linked rankings' unranked items only
   */
  static async syncCollectionToRankings(
    listId: string,
    addedTmdbId?: number,
    removedTmdbId?: number
  ): Promise<void> {
    try {
      // Find all rankings linked to this collection
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("listId", "==", listId),
        where("deleted", "==", false)
      );

      const rankingsSnapshot = await getDocs(rankingsQuery);

      // Update each linked ranking
      const updatePromises = rankingsSnapshot.docs.map(async (doc) => {
        const ranking = doc.data() as Ranking;
        const rankingId = doc.id;

        let updatedUnrankedTmdbIds = [...(ranking.unrankedTmdbIds || [])];

        // Add item to unranked if it was added to collection
        if (addedTmdbId !== undefined) {
          // Only add if not already in ranking (ranked or unranked)
          if (
            !ranking.tmdbIds.includes(addedTmdbId) &&
            !updatedUnrankedTmdbIds.includes(addedTmdbId)
          ) {
            updatedUnrankedTmdbIds.push(addedTmdbId);
          }
        }

        // Remove item from unranked if it was removed from collection
        if (removedTmdbId !== undefined) {
          updatedUnrankedTmdbIds = updatedUnrankedTmdbIds.filter(
            (id) => id !== removedTmdbId
          );
        }

        // Update ranking if unranked items changed
        if (
          JSON.stringify(updatedUnrankedTmdbIds.sort()) !==
          JSON.stringify((ranking.unrankedTmdbIds || []).sort())
        ) {
          await this.updateDocument<Ranking>(DbTable.RANKINGS, rankingId, {
            unrankedTmdbIds: updatedUnrankedTmdbIds,
            updatedAt: new Date(),
          });
        }
      });

      await Promise.all(updatePromises);
    } catch (error) {
      console.error("Error syncing collection to rankings:", error);
      // Don't throw - this is a background sync operation
    }
  }

  // ============================================================================
  // FRIEND REQUEST METHODS
  // ============================================================================

  /**
   * Creates a friend request
   * @param fromUserId ID of the user sending the request
   * @param toUserId ID of the user receiving the request
   * @returns The created friend request
   */
  static async createFriendRequest(
    fromUserId: string,
    toUserId: string
  ): Promise<FriendRequest> {
    try {
      // Check if users are already friends
      const existingFriendship = await this.getFriendship(fromUserId, toUserId);
      if (existingFriendship) {
        throw new Error("Users are already friends");
      }

      // Check if there's already a pending request
      const existingRequest = await this.getFriendRequest(fromUserId, toUserId);
      if (existingRequest && existingRequest.status === "pending") {
        throw new Error("Friend request already exists");
      }

      // Check if there's a reverse pending request
      const reverseRequest = await this.getFriendRequest(toUserId, fromUserId);
      if (reverseRequest && reverseRequest.status === "pending") {
        throw new Error("This user has already sent you a friend request");
      }

      const now = new Date();
      const requestData: Omit<FriendRequest, "id"> = {
        fromUserId,
        toUserId,
        status: "pending",
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.FRIEND_REQUESTS));
      await setDoc(docRef, this.convertDatesToTimestamps(requestData));

      return {
        id: docRef.id,
        ...requestData,
      };
    } catch (error) {
      console.error("Error creating friend request:", error);
      throw error;
    }
  }

  /**
   * Gets a friend request between two users
   * @param fromUserId ID of the user who sent the request
   * @param toUserId ID of the user who received the request
   * @returns The friend request if it exists, null otherwise
   */
  static async getFriendRequest(
    fromUserId: string,
    toUserId: string
  ): Promise<FriendRequest | null> {
    try {
      const requests = await this.getCollection<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        where("fromUserId", "==", fromUserId),
        where("toUserId", "==", toUserId),
        where("deleted", "==", false)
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
            : (
                request.createdAt as unknown as { toDate: () => Date }
              ).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (
                request.updatedAt as unknown as { toDate: () => Date }
              ).toDate(),
      };
    } catch (error) {
      console.error("Error getting friend request:", error);
      throw error;
    }
  }

  /**
   * Gets all friend requests for a user (sent or received)
   * @param userId ID of the user
   * @param status Optional status filter
   * @returns Array of friend requests
   */
  static async getFriendRequests(
    userId: string,
    status?: FriendRequest["status"]
  ): Promise<FriendRequest[]> {
    try {
      const constraints: QueryConstraint[] = [
        where("deleted", "==", false),
      ];

      if (status) {
        constraints.push(where("status", "==", status));
      }

      // Get requests where user is the sender
      const sentRequests = await this.getCollection<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        where("fromUserId", "==", userId),
        ...constraints
      );

      // Get requests where user is the receiver
      const receivedRequests = await this.getCollection<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        where("toUserId", "==", userId),
        ...constraints
      );

      const allRequests = [...sentRequests, ...receivedRequests];

      // Convert timestamps to dates
      return allRequests.map((request) => ({
        ...request,
        createdAt:
          request.createdAt instanceof Date
            ? request.createdAt
            : (
                request.createdAt as unknown as { toDate: () => Date }
              ).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (
                request.updatedAt as unknown as { toDate: () => Date }
              ).toDate(),
      }));
    } catch (error) {
      console.error("Error getting friend requests:", error);
      throw error;
    }
  }

  /**
   * Accepts a friend request
   * @param requestId ID of the friend request
   * @param fromUserId ID of the user who sent the request
   * @param toUserId ID of the user who received the request
   */
  static async acceptFriendRequest(
    requestId: string,
    fromUserId: string,
    toUserId: string
  ): Promise<void> {
    try {
      // Update request status
      await this.updateDocument<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        requestId,
        {
          status: "accepted",
          updatedAt: new Date(),
        }
      );

      // Create friendship (ensure userId1 < userId2 for consistency)
      const userId1 = fromUserId < toUserId ? fromUserId : toUserId;
      const userId2 = fromUserId < toUserId ? toUserId : fromUserId;

      const now = new Date();
      const friendshipData: Omit<Friendship, "id"> = {
        userId1,
        userId2,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.FRIENDSHIPS));
      await setDoc(docRef, this.convertDatesToTimestamps(friendshipData));
    } catch (error) {
      console.error("Error accepting friend request:", error);
      throw error;
    }
  }

  /**
   * Denies a friend request
   * @param requestId ID of the friend request
   * @param fromUserId ID of the user who sent the request (unused, kept for API consistency)
   * @param toUserId ID of the user who received the request (unused, kept for API consistency)
   */
  static async denyFriendRequest(
    requestId: string,
    _fromUserId: string,
    _toUserId: string
  ): Promise<void> {
    try {
      await this.updateDocument<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        requestId,
        {
          status: "denied",
          updatedAt: new Date(),
        }
      );
    } catch (error) {
      console.error("Error denying friend request:", error);
      throw error;
    }
  }

  /**
   * Cancels a sent friend request
   * @param requestId ID of the friend request
   */
  static async cancelFriendRequest(requestId: string): Promise<void> {
    try {
      await this.updateDocument<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        requestId,
        {
          deleted: true,
          updatedAt: new Date(),
        }
      );
    } catch (error) {
      console.error("Error canceling friend request:", error);
      throw error;
    }
  }

  // ============================================================================
  // FRIENDSHIP METHODS
  // ============================================================================

  /**
   * Gets a friendship between two users
   * @param userId1 First user ID
   * @param userId2 Second user ID
   * @returns The friendship if it exists, null otherwise
   */
  static async getFriendship(
    userId1: string,
    userId2: string
  ): Promise<Friendship | null> {
    try {
      // Ensure consistent ordering
      const id1 = userId1 < userId2 ? userId1 : userId2;
      const id2 = userId1 < userId2 ? userId2 : userId1;

      const friendships = await this.getCollection<Friendship>(
        DbTable.FRIENDSHIPS,
        where("userId1", "==", id1),
        where("userId2", "==", id2),
        where("deleted", "==", false)
      );

      if (friendships.length === 0) {
        return null;
      }

      const friendship = friendships[0];
      return {
        ...friendship,
        createdAt:
          friendship.createdAt instanceof Date
            ? friendship.createdAt
            : (
                friendship.createdAt as unknown as { toDate: () => Date }
              ).toDate(),
        updatedAt:
          friendship.updatedAt instanceof Date
            ? friendship.updatedAt
            : (
                friendship.updatedAt as unknown as { toDate: () => Date }
              ).toDate(),
      };
    } catch (error) {
      console.error("Error getting friendship:", error);
      throw error;
    }
  }

  /**
   * Gets all friendships for a user
   * @param userId ID of the user
   * @returns Array of friendships
   */
  static async getFriendships(userId: string): Promise<Friendship[]> {
    try {
      // Get friendships where user is userId1
      const friendships1 = await this.getCollection<Friendship>(
        DbTable.FRIENDSHIPS,
        where("userId1", "==", userId),
        where("deleted", "==", false)
      );

      // Get friendships where user is userId2
      const friendships2 = await this.getCollection<Friendship>(
        DbTable.FRIENDSHIPS,
        where("userId2", "==", userId),
        where("deleted", "==", false)
      );

      const allFriendships = [...friendships1, ...friendships2];

      // Convert timestamps to dates
      return allFriendships.map((friendship) => ({
        ...friendship,
        createdAt:
          friendship.createdAt instanceof Date
            ? friendship.createdAt
            : (
                friendship.createdAt as unknown as { toDate: () => Date }
              ).toDate(),
        updatedAt:
          friendship.updatedAt instanceof Date
            ? friendship.updatedAt
            : (
                friendship.updatedAt as unknown as { toDate: () => Date }
              ).toDate(),
      }));
    } catch (error) {
      console.error("Error getting friendships:", error);
      throw error;
    }
  }

  /**
   * Removes a friendship
   * @param userId1 First user ID
   * @param userId2 Second user ID
   */
  static async removeFriendship(
    userId1: string,
    userId2: string
  ): Promise<void> {
    try {
      // Ensure consistent ordering
      const id1 = userId1 < userId2 ? userId1 : userId2;
      const id2 = userId1 < userId2 ? userId2 : userId1;

      const friendships = await this.getCollection<Friendship>(
        DbTable.FRIENDSHIPS,
        where("userId1", "==", id1),
        where("userId2", "==", id2),
        where("deleted", "==", false)
      );

      if (friendships.length === 0) {
        throw new Error("Friendship not found");
      }

      await this.updateDocument<Friendship>(
        DbTable.FRIENDSHIPS,
        friendships[0].id,
        {
          deleted: true,
          updatedAt: new Date(),
        }
      );
    } catch (error) {
      console.error("Error removing friendship:", error);
      throw error;
    }
  }

  /**
   * Gets a user by their unique code
   * @param code User's unique code
   * @returns The user if found, null otherwise
   */
  static async getUserByCode(code: string): Promise<User | null> {
    try {
      const users = await this.getUsersByField("code", code);
      const user = users.find((u) => !u.deleted);
      return user || null;
    } catch (error) {
      console.error("Error getting user by code:", error);
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for pending friend requests received by a user
   * @param userId ID of the user to listen for received requests
   * @param callback Callback function that receives the count of pending requests
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToFriendRequestCount(
    userId: string,
    callback: (count: number) => void
  ): Unsubscribe {
    try {
      const requestsQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("toUserId", "==", userId),
        where("status", "==", "pending"),
        where("deleted", "==", false)
      );

      const unsubscribe = onSnapshot(
        requestsQuery,
        (querySnapshot) => {
          const count = querySnapshot.size;
          callback(count);
        },
        (error) => {
          console.error("Error in friend request count snapshot:", error);
          callback(0);
        }
      );

      return unsubscribe;
    } catch (error) {
      console.error("Error setting up friend request count listener:", error);
      callback(0);
      // Return a no-op unsubscribe function
      return () => {};
    }
  }

  /**
   * Sets up a real-time listener for friend requests (sent and received)
   * @param userId ID of the user
   * @param callback Callback function that receives the array of friend requests
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToFriendRequests(
    userId: string,
    callback: (requests: FriendRequest[]) => void
  ): Unsubscribe {
    try {
      const unsubscribeFunctions: Unsubscribe[] = [];
      const allRequests: FriendRequest[] = [];

      /**
       * Updates the combined list of requests
       */
      const updateRequests = () => {
        callback([...allRequests]);
      };

      // Listen for sent requests
      const sentQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("fromUserId", "==", userId),
        where("deleted", "==", false)
      );

      const sentUnsubscribe = onSnapshot(
        sentQuery,
        (querySnapshot) => {
          // Remove old sent requests
          const sentRequestIds = new Set(
            querySnapshot.docs.map((doc) => doc.id)
          );
          const filtered = allRequests.filter(
            (req) => req.fromUserId !== userId || sentRequestIds.has(req.id)
          );

          // Add/update sent requests
          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const request = {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as FriendRequest;

            const index = filtered.findIndex((r) => r.id === request.id);
            if (index >= 0) {
              filtered[index] = request;
            } else {
              filtered.push(request);
            }
          });

          allRequests.length = 0;
          allRequests.push(...filtered);
          updateRequests();
        },
        (error) => {
          console.error("Error in sent friend requests snapshot:", error);
        }
      );

      unsubscribeFunctions.push(sentUnsubscribe);

      // Listen for received requests
      const receivedQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("toUserId", "==", userId),
        where("deleted", "==", false)
      );

      const receivedUnsubscribe = onSnapshot(
        receivedQuery,
        (querySnapshot) => {
          // Remove old received requests
          const receivedRequestIds = new Set(
            querySnapshot.docs.map((doc) => doc.id)
          );
          const filtered = allRequests.filter(
            (req) => req.toUserId !== userId || receivedRequestIds.has(req.id)
          );

          // Add/update received requests
          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const request = {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as FriendRequest;

            const index = filtered.findIndex((r) => r.id === request.id);
            if (index >= 0) {
              filtered[index] = request;
            } else {
              filtered.push(request);
            }
          });

          allRequests.length = 0;
          allRequests.push(...filtered);
          updateRequests();
        },
        (error) => {
          console.error("Error in received friend requests snapshot:", error);
        }
      );

      unsubscribeFunctions.push(receivedUnsubscribe);

      // Return combined unsubscribe function
      return () => {
        unsubscribeFunctions.forEach((unsub) => unsub());
      };
    } catch (error) {
      console.error("Error setting up friend requests listener:", error);
      callback([]);
      return () => {};
    }
  }

  /**
   * Sets up a real-time listener for friendships
   * @param userId ID of the user
   * @param callback Callback function that receives the array of friendships
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToFriendships(
    userId: string,
    callback: (friendships: Friendship[]) => void
  ): Unsubscribe {
    try {
      const unsubscribeFunctions: Unsubscribe[] = [];
      const allFriendships: Friendship[] = [];

      /**
       * Updates the combined list of friendships
       */
      const updateFriendships = () => {
        callback([...allFriendships]);
      };

      // Listen for friendships where user is userId1
      const friendships1Query = query(
        collection(db, DbTable.FRIENDSHIPS),
        where("userId1", "==", userId),
        where("deleted", "==", false)
      );

      const friendships1Unsubscribe = onSnapshot(
        friendships1Query,
        (querySnapshot) => {
          // Remove old userId1 friendships
          const friendshipIds = new Set(
            querySnapshot.docs.map((doc) => doc.id)
          );
          const filtered = allFriendships.filter(
            (f) => f.userId1 !== userId || friendshipIds.has(f.id)
          );

          // Add/update userId1 friendships
          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const friendship = {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as Friendship;

            const index = filtered.findIndex((f) => f.id === friendship.id);
            if (index >= 0) {
              filtered[index] = friendship;
            } else {
              filtered.push(friendship);
            }
          });

          allFriendships.length = 0;
          allFriendships.push(...filtered);
          updateFriendships();
        },
        (error) => {
          console.error("Error in userId1 friendships snapshot:", error);
        }
      );

      unsubscribeFunctions.push(friendships1Unsubscribe);

      // Listen for friendships where user is userId2
      const friendships2Query = query(
        collection(db, DbTable.FRIENDSHIPS),
        where("userId2", "==", userId),
        where("deleted", "==", false)
      );

      const friendships2Unsubscribe = onSnapshot(
        friendships2Query,
        (querySnapshot) => {
          // Remove old userId2 friendships
          const friendshipIds = new Set(
            querySnapshot.docs.map((doc) => doc.id)
          );
          const filtered = allFriendships.filter(
            (f) => f.userId2 !== userId || friendshipIds.has(f.id)
          );

          // Add/update userId2 friendships
          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const friendship = {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as Friendship;

            const index = filtered.findIndex((f) => f.id === friendship.id);
            if (index >= 0) {
              filtered[index] = friendship;
            } else {
              filtered.push(friendship);
            }
          });

          allFriendships.length = 0;
          allFriendships.push(...filtered);
          updateFriendships();
        },
        (error) => {
          console.error("Error in userId2 friendships snapshot:", error);
        }
      );

      unsubscribeFunctions.push(friendships2Unsubscribe);

      // Return combined unsubscribe function
      return () => {
        unsubscribeFunctions.forEach((unsub) => unsub());
      };
    } catch (error) {
      console.error("Error setting up friendships listener:", error);
      callback([]);
      return () => {};
    }
  }
}
