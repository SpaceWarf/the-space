import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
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
import { FRIEND_REQUEST_STATUS } from "../constants";
import { DbTable } from "../state/db";
import type { FriendRequest } from "../state/friend-request";
import type { ImportRequest } from "../state/import-request";
import type { Item } from "../state/item";
import type { Announcement } from "../state/announcement";
import type { ItemDeleteLock } from "../state/item-delete-lock";
import type { List } from "../state/list";
import type { Notification } from "../state/notification";
import type { Ranking } from "../state/ranking";
import type { ShareRequest } from "../state/share-request";
import type { User } from "../state/user";
import { generateFollowCode } from "../utils/codeGenerator";
import { ErrorHandler } from "../utils/errorHandler";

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
      ErrorHandler.handle(error, `Get Document from ${collectionName}`);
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
      ErrorHandler.handle(error, `Get Collection ${collectionName}`);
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
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        data as Record<string, unknown>
      );
      // Convert all Date objects to Firestore Timestamps
      const convertedData = this.convertDatesToTimestamps(cleanedData);
      await setDoc(docRef, convertedData, { merge: true });
    } catch (error) {
      ErrorHandler.handle(error, `Set Document in ${collectionName}`);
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
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        data as Record<string, unknown>
      );
      // Convert all Date objects to Firestore Timestamps
      const convertedData = this.convertDatesToTimestamps(cleanedData);
      await updateDoc(docRef, convertedData as DocumentData);
    } catch (error) {
      ErrorHandler.handle(error, `Update Document in ${collectionName}`);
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
      ErrorHandler.handle(error, "Get User");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for user data
   * @param userId ID of the user
   * @param callback Callback function that receives the user data or null
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToUser(
    userId: string,
    callback: (user: User | null) => void
  ): Unsubscribe {
    try {
      const userDocRef = doc(db, DbTable.USERS, userId);

      const unsubscribe = onSnapshot(
        userDocRef,
        (docSnapshot) => {
          if (docSnapshot.exists()) {
            const data = docSnapshot.data();
            const user = { id: docSnapshot.id, ...data } as unknown as User;

            // Convert Firestore timestamps to Date objects
            const userData: User = {
              ...user,
              createdAt:
                user.createdAt instanceof Date
                  ? user.createdAt
                  : (
                      user.createdAt as unknown as { toDate: () => Date }
                    ).toDate(),
              updatedAt:
                user.updatedAt instanceof Date
                  ? user.updatedAt
                  : (
                      user.updatedAt as unknown as { toDate: () => Date }
                    ).toDate(),
            };

            callback(userData);
          } else {
            callback(null);
          }
        },
        (error) => {
          ErrorHandler.handle(error, "User Snapshot");
          callback(null);
        }
      );

      return unsubscribe;
    } catch (error) {
      ErrorHandler.handle(error, "Setup User Listener");
      callback(null);
      // Return a no-op unsubscribe function
      return () => {};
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
      ErrorHandler.handle(error, "Set User");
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
      ErrorHandler.handle(error, "Get Users");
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
      ErrorHandler.handle(error, "Error getting users by field");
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
      ErrorHandler.handle(error, "Validate Friend Code Uniqueness");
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
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        userData as Record<string, unknown>
      );
      await setDoc(docRef, this.convertDatesToTimestamps(cleanedData));

      return {
        id: userId,
        ...userData,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create User");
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
      ErrorHandler.handle(error, "Get Items");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for all items for a user
   * @param userId ID of the user
   * @param callback Callback function that receives the items array
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToItems(
    userId: string,
    callback: (items: Item[]) => void
  ): Unsubscribe {
    try {
      const itemsQuery = query(
        collection(db, DbTable.ITEMS),
        where("userId", "==", userId),
        where("deleted", "==", false)
      );

      const unsubscribe = onSnapshot(
        itemsQuery,
        (querySnapshot) => {
          const items: Item[] = querySnapshot.docs.map((doc) => {
            const data = doc.data();
            const item = { id: doc.id, ...data } as unknown as Item;

            // Convert Firestore timestamps to Date objects
            return {
              ...item,
              createdAt: this.timestampToDate(item.createdAt),
              updatedAt: this.timestampToDate(item.updatedAt),
            };
          });

          callback(items);
        },
        (error) => {
          ErrorHandler.handle(error, "Items Snapshot");
          callback([]);
        }
      );

      return unsubscribe;
    } catch (error) {
      ErrorHandler.handle(error, "Setup Items Listener");
      callback([]);
      // Return a no-op unsubscribe function
      return () => {};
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
      ErrorHandler.handle(error, "Get Item");
      throw error;
    }
  }

  /**
   * Removes undefined values from an object recursively
   * Firestore doesn't accept undefined values
   * Handles nested objects and arrays
   */
  private static removeUndefinedValues<T extends Record<string, unknown>>(
    data: T
  ): Partial<T> {
    const cleaned: Partial<T> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) {
        // Skip undefined values
        continue;
      }
      if (Array.isArray(value)) {
        // Recursively clean array items and filter out undefined values
        const cleanedArray = value
          .map((item) => {
            if (item === undefined) {
              return undefined; // Mark for filtering
            }
            if (item && typeof item === "object" && !(item instanceof Date)) {
              return this.removeUndefinedValues(
                item as Record<string, unknown>
              );
            }
            return item;
          })
          .filter((item) => item !== undefined); // Remove undefined values from array
        cleaned[key as keyof T] = cleanedArray as T[keyof T];
      } else if (
        value &&
        typeof value === "object" &&
        !(value instanceof Date)
      ) {
        // Recursively clean nested objects
        cleaned[key as keyof T] = this.removeUndefinedValues(
          value as Record<string, unknown>
        ) as T[keyof T];
      } else {
        cleaned[key as keyof T] = value as T[keyof T];
      }
    }
    return cleaned;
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

      // Remove undefined values before saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        fullItemData as Record<string, unknown>
      );

      const docRef = doc(collection(db, DbTable.ITEMS));
      // Remove undefined values before converting dates and saving to Firestore
      // (cleanedData already has undefined removed, but ensure dates are converted)
      const convertedData = this.convertDatesToTimestamps(cleanedData);
      await setDoc(docRef, convertedData);

      // Increment delete lock if item status is to_watch or watching
      if (itemData.status === "to_watch" || itemData.status === "watching") {
        await this.incrementDeleteLock(itemData.tmdbId);
      }

      return {
        id: docRef.id,
        ...fullItemData,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create Item");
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
      // Get the current item to check status changes
      const currentItem = await this.getDocument<Item>(DbTable.ITEMS, itemId);
      if (!currentItem) {
        throw new Error("Item not found");
      }

      const updateData: Record<string, unknown> = {
        ...itemData,
        updatedAt: new Date(),
      };

      // Remove other undefined values before saving to Firestore
      const cleanedData = this.removeUndefinedValues(updateData);

      await this.updateDocument<Item>(
        DbTable.ITEMS,
        itemId,
        cleanedData as Partial<Item>
      );

      // Manage delete locks based on status changes
      if (itemData.status !== undefined) {
        const oldStatus = currentItem.status;
        const newStatus = itemData.status;

        // If moving from watched to to_watch or watching, increment
        if (
          oldStatus === "watched" &&
          (newStatus === "to_watch" || newStatus === "watching")
        ) {
          await this.incrementDeleteLock(currentItem.tmdbId);
        }
        // If moving from to_watch or watching to watched, decrement
        else if (
          (oldStatus === "to_watch" || oldStatus === "watching") &&
          newStatus === "watched"
        ) {
          await this.decrementDeleteLock(currentItem.tmdbId);
        }
        // If moving between to_watch and watching, no change needed
      }
    } catch (error) {
      ErrorHandler.handle(error, "Update Item");
      throw error;
    }
  }

  /**
   * Deletes an item (soft delete)
   * Also deletes all associated import requests for the item
   */
  static async deleteItem(itemId: string): Promise<void> {
    try {
      // Get the item first to check its status and tmdbId
      const item = await this.getDocument<Item>(DbTable.ITEMS, itemId);
      if (!item) {
        throw new Error("Item not found");
      }

      // Decrement delete lock if item was in to_watch or watching status
      if (item.status === "to_watch" || item.status === "watching") {
        await this.decrementDeleteLock(item.tmdbId);
      }

      // Delete all import requests for this item (including season-specific requests if applicable)
      await this.deleteImportRequestsByItem(
        item.tmdbId,
        item.mediaType,
        undefined,
        item.userId
      );

      await this.updateDocument<Item>(DbTable.ITEMS, itemId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      ErrorHandler.handle(error, "Delete Item");
      throw error;
    }
  }

  // ============================================================================
  // ITEM DELETE LOCKS
  // ============================================================================

  /**
   * Gets the delete lock for a specific tmdbId
   */
  static async getDeleteLock(tmdbId: number): Promise<ItemDeleteLock | null> {
    try {
      const lockQuery = query(
        collection(db, DbTable.ITEM_DELETE_LOCKS),
        where("tmdbId", "==", tmdbId),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(lockQuery);

      if (querySnapshot.empty) {
        return null;
      }

      const doc = querySnapshot.docs[0];
      const data = doc.data();
      return {
        id: doc.id,
        tmdbId: data.tmdbId,
        count: data.count,
        adminLocked: data.adminLocked ?? false,
        createdAt: this.timestampToDate(data.createdAt),
        updatedAt: this.timestampToDate(data.updatedAt),
        deleted: data.deleted,
      } as ItemDeleteLock;
    } catch (error) {
      ErrorHandler.handle(error, "Get Delete Lock");
      throw error;
    }
  }

  /**
   * Increments the delete lock count for a tmdbId
   * Creates the lock if it doesn't exist
   */
  static async incrementDeleteLock(tmdbId: number): Promise<void> {
    try {
      const lockQuery = query(
        collection(db, DbTable.ITEM_DELETE_LOCKS),
        where("tmdbId", "==", tmdbId),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(lockQuery);

      if (querySnapshot.empty) {
        // Create new lock
        const now = new Date();
        const lockData: Omit<ItemDeleteLock, "id"> = {
          tmdbId,
          count: 1,
          adminLocked: false,
          createdAt: now,
          updatedAt: now,
          deleted: false,
        };
        const docRef = doc(collection(db, DbTable.ITEM_DELETE_LOCKS));
        const convertedData = this.convertDatesToTimestamps(
          lockData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);
      } else {
        // Increment existing lock
        const lockDoc = querySnapshot.docs[0];
        await updateDoc(lockDoc.ref, {
          count: increment(1),
          updatedAt: this.toFirestoreTimestamp(new Date()),
        });
      }
    } catch (error) {
      ErrorHandler.handle(error, "Increment Delete Lock");
      throw error;
    }
  }

  /**
   * Updates the adminLocked status for a delete lock
   * Creates the lock if it doesn't exist
   */
  static async updateDeleteLockAdminStatus(
    tmdbId: number,
    adminLocked: boolean
  ): Promise<void> {
    try {
      const lockQuery = query(
        collection(db, DbTable.ITEM_DELETE_LOCKS),
        where("tmdbId", "==", tmdbId),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(lockQuery);

      if (querySnapshot.empty) {
        // Create new lock with adminLocked status
        const now = new Date();
        const lockData: Omit<ItemDeleteLock, "id"> = {
          tmdbId,
          count: 0,
          adminLocked,
          createdAt: now,
          updatedAt: now,
          deleted: false,
        };
        const docRef = doc(collection(db, DbTable.ITEM_DELETE_LOCKS));
        const convertedData = this.convertDatesToTimestamps(
          lockData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);
      } else {
        // Update existing lock
        const lockDoc = querySnapshot.docs[0];
        await updateDoc(lockDoc.ref, {
          adminLocked,
          updatedAt: this.toFirestoreTimestamp(new Date()),
        });
      }
    } catch (error) {
      ErrorHandler.handle(error, "Update Delete Lock Admin Status");
      throw error;
    }
  }

  /**
   * Gets all admin-locked delete locks
   */
  static async getAdminLockedItems(): Promise<ItemDeleteLock[]> {
    try {
      const lockQuery = query(
        collection(db, DbTable.ITEM_DELETE_LOCKS),
        where("adminLocked", "==", true),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(lockQuery);

      return querySnapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          tmdbId: data.tmdbId,
          count: data.count,
          adminLocked: data.adminLocked ?? false,
          createdAt: this.timestampToDate(data.createdAt),
          updatedAt: this.timestampToDate(data.updatedAt),
          deleted: data.deleted,
        } as ItemDeleteLock;
      });
    } catch (error) {
      ErrorHandler.handle(error, "Get Admin Locked Items");
      throw error;
    }
  }

  /**
   * Gets all items across all users with a specific tmdbId
   * Used for syncing lock counts
   */
  static async getAllItemsByTmdbId(tmdbId: number): Promise<Item[]> {
    try {
      const itemsQuery = query(
        collection(db, DbTable.ITEMS),
        where("tmdbId", "==", tmdbId),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(itemsQuery);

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
      ErrorHandler.handle(error, "Get All Items by TMDB ID");
      throw error;
    }
  }

  /**
   * Gets every non-deleted library item across all users.
   * Intended for admin tooling (e.g. finding downloads not present in any
   * user's library). Returns the full Item list so callers can reduce it to
   * whatever shape they need (such as a Set of tmdbIds).
   * @returns Promise resolving to all non-deleted library items
   */
  static async getAllLibraryItems(): Promise<Item[]> {
    try {
      const itemsQuery = query(
        collection(db, DbTable.ITEMS),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(itemsQuery);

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
      ErrorHandler.handle(error, "Get All Library Items");
      throw error;
    }
  }

  /**
   * Syncs the delete lock count by counting all items with to_watch or watching status
   * @param tmdbId The TMDB ID to sync
   * @returns The synced count
   */
  static async syncDeleteLockCount(tmdbId: number): Promise<number> {
    try {
      const items = await this.getAllItemsByTmdbId(tmdbId);
      const count = items.filter(
        (item) => item.status === "to_watch" || item.status === "watching"
      ).length;

      // Update or create the lock with the synced count
      const lockQuery = query(
        collection(db, DbTable.ITEM_DELETE_LOCKS),
        where("tmdbId", "==", tmdbId),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(lockQuery);

      if (querySnapshot.empty) {
        // Create new lock with synced count
        const now = new Date();
        const lockData: Omit<ItemDeleteLock, "id"> = {
          tmdbId,
          count,
          adminLocked: false,
          createdAt: now,
          updatedAt: now,
          deleted: false,
        };
        const docRef = doc(collection(db, DbTable.ITEM_DELETE_LOCKS));
        const convertedData = this.convertDatesToTimestamps(
          lockData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);
      } else {
        // Update existing lock with synced count
        const lockDoc = querySnapshot.docs[0];
        await updateDoc(lockDoc.ref, {
          count,
          updatedAt: this.toFirestoreTimestamp(new Date()),
        });
      }

      return count;
    } catch (error) {
      ErrorHandler.handle(error, "Sync Delete Lock Count");
      throw error;
    }
  }

  /**
   * Resets the delete lock count to 0 for a tmdbId
   * Creates the lock if it doesn't exist
   * This preserves the adminLocked property and maintains a record of all items
   */
  static async resetDeleteLockCount(tmdbId: number): Promise<void> {
    try {
      const lockQuery = query(
        collection(db, DbTable.ITEM_DELETE_LOCKS),
        where("tmdbId", "==", tmdbId),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(lockQuery);

      if (querySnapshot.empty) {
        // Create new lock with count 0
        const now = new Date();
        const lockData: Omit<ItemDeleteLock, "id"> = {
          tmdbId,
          count: 0,
          adminLocked: false,
          createdAt: now,
          updatedAt: now,
          deleted: false,
        };
        const docRef = doc(collection(db, DbTable.ITEM_DELETE_LOCKS));
        const convertedData = this.convertDatesToTimestamps(
          lockData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);
      } else {
        // Reset count to 0
        const lockDoc = querySnapshot.docs[0];
        await updateDoc(lockDoc.ref, {
          count: 0,
          updatedAt: this.toFirestoreTimestamp(new Date()),
        });
      }
    } catch (error) {
      ErrorHandler.handle(error, "Reset Delete Lock Count");
      throw error;
    }
  }

  /**
   * Decrements the delete lock count for a tmdbId
   * Never deletes the lock - sets count to 0 if it would go below 0
   * This preserves the adminLocked property and maintains a record of all items
   */
  static async decrementDeleteLock(tmdbId: number): Promise<void> {
    try {
      const lockQuery = query(
        collection(db, DbTable.ITEM_DELETE_LOCKS),
        where("tmdbId", "==", tmdbId),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(lockQuery);

      if (querySnapshot.empty) {
        // Lock doesn't exist, nothing to decrement
        return;
      }

      const lockDoc = querySnapshot.docs[0];
      const currentCount = lockDoc.data().count;

      if (currentCount <= 1) {
        // Set count to 0 instead of deleting the lock
        // This preserves the adminLocked property and maintains a record
        await updateDoc(lockDoc.ref, {
          count: 0,
          updatedAt: this.toFirestoreTimestamp(new Date()),
        });
      } else {
        // Decrement the count
        await updateDoc(lockDoc.ref, {
          count: increment(-1),
          updatedAt: this.toFirestoreTimestamp(new Date()),
        });
      }
    } catch (error) {
      ErrorHandler.handle(error, "Decrement Delete Lock");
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
      ErrorHandler.handle(error, "Get Lists");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for all lists for a user
   * @param userId ID of the user
   * @param callback Callback function that receives the lists array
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

      /**
       * Merges owned and shared lists and calls the callback
       */
      const mergeAndCallback = () => {
        // Get owned list IDs to avoid duplicates
        const ownedListIds = new Set<string>();
        ownedLists.forEach((list) => {
          ownedListIds.add(list.id);
        });

        // Filter out shared lists that are also owned
        const sharedLists = Array.from(sharedListsMap.values()).filter(
          (list) => !ownedListIds.has(list.id)
        );

        // Merge owned and shared lists
        const allLists = [...ownedLists, ...sharedLists];
        callback(allLists);
      };

      // Set up listener for owned lists
      const unsubscribeOwned = onSnapshot(
        listsQuery,
        (querySnapshot) => {
          ownedLists = querySnapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as List;
          });

          // Merge with shared lists and call callback
          mergeAndCallback();
        },
        (error) => {
          ErrorHandler.handle(error, "Owned Lists Snapshot");
          ownedLists = [];
          mergeAndCallback();
        }
      );

      // Set up real-time listeners for shared lists
      if (acceptedShareRequests && acceptedShareRequests.length > 0) {
        // Get unique shared list IDs
        const sharedListIds = new Set<string>();
        acceptedShareRequests.forEach((req) => {
          if (req.status === "accepted" && req.listId) {
            sharedListIds.add(req.listId);
          }
        });

        // Set up listeners for each shared list
        sharedListIds.forEach((listId) => {
          const listDocRef = doc(db, DbTable.LISTS, listId);
          const unsubscribeShared = onSnapshot(
            listDocRef,
            (docSnapshot) => {
              if (docSnapshot.exists()) {
                const data = docSnapshot.data();
                // Only include if not deleted and not owned by current user
                if (!data.deleted && data.userId !== userId) {
                  const list: List = {
                    id: docSnapshot.id,
                    ...data,
                    createdAt: this.timestampToDate(data.createdAt),
                    updatedAt: this.timestampToDate(data.updatedAt),
                  } as List;
                  sharedListsMap.set(listId, list);
                } else {
                  sharedListsMap.delete(listId);
                }
              } else {
                sharedListsMap.delete(listId);
              }
              mergeAndCallback();
            },
            (error) => {
              ErrorHandler.handle(error, `Shared List Snapshot (${listId})`);
              sharedListsMap.delete(listId);
              mergeAndCallback();
            }
          );
          sharedListUnsubscribes.push(unsubscribeShared);
        });
      }

      // Return cleanup function
      return () => {
        unsubscribeOwned();
        sharedListUnsubscribes.forEach((unsub) => unsub());
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Lists Listener");
      callback([]);
      // Return a no-op unsubscribe function
      return () => {};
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
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        newList as Record<string, unknown>
      );
      const convertedData = this.convertDatesToTimestamps(cleanedData);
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
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        updateData as Record<string, unknown>
      );
      await this.updateDocument<List>(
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
      await this.updateDocument<List>(DbTable.LISTS, listId, {
        deleted: true,
        updatedAt: new Date(),
      });

      // Get all share requests for this list
      const shareRequests = await this.getShareRequestsByListId(listId);

      // Hard delete all share requests
      for (const shareRequest of shareRequests) {
        const docRef = doc(db, DbTable.SHARE_REQUESTS, shareRequest.id);
        await deleteDoc(docRef);
      }
    } catch (error) {
      ErrorHandler.handle(error, "Delete List");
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
      ErrorHandler.handle(error, "Get Rankings");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for all rankings for a user
   * @param userId ID of the user
   * @param callback Callback function that receives the rankings array
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToRankings(
    userId: string,
    callback: (rankings: Ranking[]) => void,
    acceptedShareRequests?: ShareRequest[]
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

      /**
       * Merges owned and shared rankings and calls the callback
       */
      const mergeAndCallback = () => {
        // Get owned ranking IDs to avoid duplicates
        const ownedRankingIds = new Set<string>();
        ownedRankings.forEach((ranking) => {
          ownedRankingIds.add(ranking.id);
        });

        // Filter out shared rankings that are also owned
        const sharedRankings = Array.from(sharedRankingsMap.values()).filter(
          (ranking) => !ownedRankingIds.has(ranking.id)
        );

        // Merge owned and shared rankings
        const allRankings = [...ownedRankings, ...sharedRankings];
        callback(allRankings);
      };

      // Set up listener for owned rankings
      const unsubscribeOwned = onSnapshot(
        rankingsQuery,
        (querySnapshot) => {
          ownedRankings = querySnapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as Ranking;
          });

          // Merge with shared rankings and call callback
          mergeAndCallback();
        },
        (error) => {
          ErrorHandler.handle(error, "Owned Rankings Snapshot");
          ownedRankings = [];
          mergeAndCallback();
        }
      );

      // Set up real-time listeners for shared rankings
      if (acceptedShareRequests && acceptedShareRequests.length > 0) {
        // Get unique shared ranking IDs
        const sharedRankingIds = new Set<string>();
        acceptedShareRequests.forEach((req) => {
          if (req.status === "accepted" && req.rankingId) {
            sharedRankingIds.add(req.rankingId);
          }
        });

        // Set up listeners for each shared ranking
        sharedRankingIds.forEach((rankingId) => {
          const rankingDocRef = doc(db, DbTable.RANKINGS, rankingId);
          const unsubscribeShared = onSnapshot(
            rankingDocRef,
            (docSnapshot) => {
              if (docSnapshot.exists()) {
                const data = docSnapshot.data();
                // Only include if not deleted and not owned by current user
                if (!data.deleted && data.userId !== userId) {
                  const ranking: Ranking = {
                    id: docSnapshot.id,
                    ...data,
                    createdAt: this.timestampToDate(data.createdAt),
                    updatedAt: this.timestampToDate(data.updatedAt),
                  } as Ranking;
                  sharedRankingsMap.set(rankingId, ranking);
                } else {
                  sharedRankingsMap.delete(rankingId);
                }
              } else {
                sharedRankingsMap.delete(rankingId);
              }
              mergeAndCallback();
            },
            (error) => {
              ErrorHandler.handle(
                error,
                `Shared Ranking Snapshot (${rankingId})`
              );
              sharedRankingsMap.delete(rankingId);
              mergeAndCallback();
            }
          );
          sharedRankingUnsubscribes.push(unsubscribeShared);
        });
      }

      // Return a function that unsubscribes from all listeners
      return () => {
        unsubscribeOwned();
        sharedRankingUnsubscribes.forEach((unsub) => unsub());
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Rankings Listener");
      callback([]);
      // Return a no-op unsubscribe function
      return () => {};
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
            // Only return if not deleted
            if (!data.deleted) {
              const ranking: Ranking = {
                id: docSnapshot.id,
                ...data,
                createdAt: this.timestampToDate(data.createdAt),
                updatedAt: this.timestampToDate(data.updatedAt),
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
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        newRanking as Record<string, unknown>
      );
      await setDoc(docRef, this.convertDatesToTimestamps(cleanedData));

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
      // Get the current ranking to check if it's a parent ranking
      const currentRanking = await this.getRanking(rankingId);
      if (!currentRanking) {
        throw new Error("Ranking not found");
      }

      // Only sync to recipient rankings if this is a parent ranking (not a recipient ranking itself)
      const isParentRanking = !currentRanking.parentRankingId;

      // Prepare update data
      const updateData = {
        ...rankingData,
        updatedAt: new Date(),
      };
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        updateData as Record<string, unknown>
      );
      await this.updateDocument<Ranking>(
        DbTable.RANKINGS,
        rankingId,
        cleanedData as Partial<Ranking>
      );

      // If this is a parent ranking and items were modified, sync to recipient rankings
      if (
        isParentRanking &&
        (rankingData.items !== undefined ||
          rankingData.unrankedItems !== undefined)
      ) {
        try {
          await this.syncRankingToRecipients(rankingId);
        } catch (error) {
          // Log error but don't fail the update operation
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
      await this.updateDocument<Ranking>(DbTable.RANKINGS, rankingId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      ErrorHandler.handle(error, "Delete Ranking");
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
          createdAt: this.timestampToDate(data.createdAt),
          updatedAt: this.timestampToDate(data.updatedAt),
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
        createdAt: this.timestampToDate(data.createdAt),
        updatedAt: this.timestampToDate(data.updatedAt),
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
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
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
      // Return a no-op unsubscribe function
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
      // Get the updated parent ranking to get current items
      const parentRanking = await this.getRanking(parentRankingId);
      if (!parentRanking) {
        return;
      }

      // Find all recipient rankings for this parent ranking
      const recipientRankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("parentRankingId", "==", parentRankingId),
        where("deleted", "==", false)
      );
      const recipientRankingsSnapshot = await getDocs(recipientRankingsQuery);

      // Update each recipient ranking
      const updatePromises = recipientRankingsSnapshot.docs.map(async (doc) => {
        const recipientRanking = doc.data() as Ranking;
        const recipientRankingId = doc.id;

        // Get current items from parent ranking
        const parentItems = parentRanking.items || [];
        const parentUnrankedItems = parentRanking.unrankedItems || [];

        // Get current items from recipient ranking
        const recipientItems = recipientRanking.items || [];
        const recipientUnrankedItems = recipientRanking.unrankedItems || [];

        // Create sets of tmdbIds for easier lookup
        const recipientItemIds = new Set(
          recipientItems.map((item) => item.tmdbId)
        );
        const parentItemIds = new Set(parentItems.map((item) => item.tmdbId));
        const parentUnrankedItemIds = new Set(
          parentUnrankedItems.map((item) => item.tmdbId)
        );

        // Build updated items arrays
        // Keep items that are still in parent (either ranked or unranked)
        const updatedRecipientItems = recipientItems.filter(
          (item) =>
            parentItemIds.has(item.tmdbId) ||
            parentUnrankedItemIds.has(item.tmdbId)
        );

        // Build updated unranked items
        // Start with items from parent that are not in recipient's ranked items
        const updatedRecipientUnrankedItems: Array<
          import("../state/list").ListItemMetadata
        > = [];

        // Add items from parent unranked that recipient hasn't ranked yet
        parentUnrankedItems.forEach((parentItem) => {
          if (!recipientItemIds.has(parentItem.tmdbId)) {
            // Find existing metadata from recipient or use parent metadata
            const existingMetadata = recipientUnrankedItems.find(
              (item) => item.tmdbId === parentItem.tmdbId
            );
            updatedRecipientUnrankedItems.push(existingMetadata || parentItem);
          }
        });

        // Add items from parent ranked that recipient hasn't ranked yet
        parentItems.forEach((parentItem) => {
          if (
            !recipientItemIds.has(parentItem.tmdbId) &&
            !updatedRecipientUnrankedItems.some(
              (item) => item.tmdbId === parentItem.tmdbId
            )
          ) {
            // Find existing metadata from recipient or use parent metadata
            const existingMetadata = recipientUnrankedItems.find(
              (item) => item.tmdbId === parentItem.tmdbId
            );
            updatedRecipientUnrankedItems.push(existingMetadata || parentItem);
          }
        });

        // Update recipient ranking
        await this.updateDocument<Ranking>(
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
      // Check if recipient ranking already exists
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("userId", "==", userId),
        where("parentRankingId", "==", parentRankingId),
        where("deleted", "==", false)
      );

      const querySnapshot = await getDocs(rankingsQuery);
      if (!querySnapshot.empty) {
        // Return existing recipient ranking
        const doc = querySnapshot.docs[0];
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: this.timestampToDate(data.createdAt),
          updatedAt: this.timestampToDate(data.updatedAt),
        } as Ranking;
      }

      // Create new recipient ranking based on parent
      const now = new Date();
      const recipientRanking: Omit<Ranking, "id"> = {
        userId,
        name: parentRanking.name,
        items: [], // Start with empty ranked items
        unrankedItems: [
          ...parentRanking.items,
          ...(parentRanking.unrankedItems || []),
        ], // All items start as unranked
        parentRankingId,
        pinned: false,
        listId: parentRanking.listId,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.RANKINGS));
      const cleanedData = this.removeUndefinedValues(
        recipientRanking as Record<string, unknown>
      );
      await setDoc(docRef, this.convertDatesToTimestamps(cleanedData));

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
    addedItemMetadata?: import("../state/list").ListItemMetadata,
    removedItemMetadata?: import("../state/list").ListItemMetadata
  ): Promise<void> {
    try {
      // Find all rankings linked to this collection
      const rankingsQuery = query(
        collection(db, DbTable.RANKINGS),
        where("listId", "==", listId),
        where("deleted", "==", false)
      );

      const rankingsSnapshot = await getDocs(rankingsQuery);
      const parentRankingIds: string[] = [];

      // Update each linked ranking
      const updatePromises = rankingsSnapshot.docs.map(async (doc) => {
        const ranking = doc.data() as Ranking;
        const rankingId = doc.id;

        // Track parent ranking IDs (rankings that are not recipient rankings)
        if (!ranking.parentRankingId) {
          parentRankingIds.push(rankingId);
        }

        let updatedUnrankedItems = [...(ranking.unrankedItems || [])];

        // Add item to unranked if it was added to collection
        if (addedItemMetadata !== undefined) {
          // Check if this exact item (tmdbId + seasonNumber) is already in ranking
          const isInRanked = ranking.items.some((item) => {
            if (item.tmdbId !== addedItemMetadata.tmdbId) {
              return false;
            }
            if (addedItemMetadata.mediaType === "movie") {
              return true;
            }
            return item.seasonNumber === addedItemMetadata.seasonNumber;
          });

          const isInUnranked = updatedUnrankedItems.some((item) => {
            if (item.tmdbId !== addedItemMetadata.tmdbId) {
              return false;
            }
            if (addedItemMetadata.mediaType === "movie") {
              return true;
            }
            return item.seasonNumber === addedItemMetadata.seasonNumber;
          });

          if (!isInRanked && !isInUnranked) {
            updatedUnrankedItems.push(addedItemMetadata);
          }
        }

        // Remove item from unranked if it was removed from collection
        if (removedItemMetadata !== undefined) {
          updatedUnrankedItems = updatedUnrankedItems.filter((item) => {
            // Must match tmdbId first
            if (item.tmdbId !== removedItemMetadata.tmdbId) {
              return true; // Keep items with different tmdbId
            }

            // For movies, tmdbId match is sufficient to remove
            if (removedItemMetadata.mediaType === "movie") {
              return false; // Remove this item
            }

            // For TV shows, must also match seasonNumber
            const itemSeason = item.seasonNumber;
            const removedSeason = removedItemMetadata.seasonNumber;

            // If both are undefined, they match (remove whole show)
            if (itemSeason === undefined && removedSeason === undefined) {
              return false; // Remove this item
            }

            // If one is undefined and the other isn't, they don't match (keep)
            if (itemSeason === undefined || removedSeason === undefined) {
              return true; // Keep this item
            }

            // Both have seasonNumber, compare them
            return itemSeason !== removedSeason; // Keep if different season
          });
        }

        // Update ranking if unranked items changed
        if (
          JSON.stringify(updatedUnrankedItems.map((i) => i.tmdbId).sort()) !==
          JSON.stringify(
            (ranking.unrankedItems || []).map((i) => i.tmdbId).sort()
          )
        ) {
          await this.updateDocument<Ranking>(DbTable.RANKINGS, rankingId, {
            unrankedItems: updatedUnrankedItems,
            updatedAt: new Date(),
          });
        }
      });

      await Promise.all(updatePromises);

      // Also sync to recipient rankings for each parent ranking
      if (parentRankingIds.length > 0) {
        const recipientUpdatePromises = parentRankingIds.map(
          async (parentRankingId) => {
            try {
              // Find all recipient rankings for this parent ranking
              const recipientRankingsQuery = query(
                collection(db, DbTable.RANKINGS),
                where("parentRankingId", "==", parentRankingId),
                where("deleted", "==", false)
              );
              const recipientRankingsSnapshot = await getDocs(
                recipientRankingsQuery
              );

              // Update each recipient ranking
              const recipientUpdates = recipientRankingsSnapshot.docs.map(
                async (doc) => {
                  const recipientRanking = doc.data() as Ranking;
                  const recipientRankingId = doc.id;

                  let updatedUnrankedItems = [
                    ...(recipientRanking.unrankedItems || []),
                  ];

                  // Add item to unranked if it was added to collection
                  if (addedItemMetadata !== undefined) {
                    // Check if this exact item (tmdbId + seasonNumber) is already in ranking
                    const isInRanked = recipientRanking.items.some((item) => {
                      if (item.tmdbId !== addedItemMetadata.tmdbId) {
                        return false;
                      }
                      if (addedItemMetadata.mediaType === "movie") {
                        return true;
                      }
                      return (
                        item.seasonNumber === addedItemMetadata.seasonNumber
                      );
                    });

                    const isInUnranked = updatedUnrankedItems.some((item) => {
                      if (item.tmdbId !== addedItemMetadata.tmdbId) {
                        return false;
                      }
                      if (addedItemMetadata.mediaType === "movie") {
                        return true;
                      }
                      return (
                        item.seasonNumber === addedItemMetadata.seasonNumber
                      );
                    });

                    if (!isInRanked && !isInUnranked) {
                      updatedUnrankedItems.push(addedItemMetadata);
                    }
                  }

                  // Remove item from unranked if it was removed from collection
                  if (removedItemMetadata !== undefined) {
                    updatedUnrankedItems = updatedUnrankedItems.filter(
                      (item) => {
                        // Must match tmdbId first
                        if (item.tmdbId !== removedItemMetadata.tmdbId) {
                          return true; // Keep items with different tmdbId
                        }

                        // For movies, tmdbId match is sufficient to remove
                        if (removedItemMetadata.mediaType === "movie") {
                          return false; // Remove this item
                        }

                        // For TV shows, must also match seasonNumber
                        const itemSeason = item.seasonNumber;
                        const removedSeason = removedItemMetadata.seasonNumber;

                        // If both are undefined, they match (remove whole show)
                        if (
                          itemSeason === undefined &&
                          removedSeason === undefined
                        ) {
                          return false; // Remove this item
                        }

                        // If one is undefined and the other isn't, they don't match (keep)
                        if (
                          itemSeason === undefined ||
                          removedSeason === undefined
                        ) {
                          return true; // Keep this item
                        }

                        // Both have seasonNumber, compare them
                        return itemSeason !== removedSeason; // Keep if different season
                      }
                    );
                  }

                  // Update recipient ranking if unranked items changed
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
                    await this.updateDocument<Ranking>(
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
              // Log error but don't fail the sync operation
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
      if (
        existingRequest &&
        existingRequest.status === FRIEND_REQUEST_STATUS.PENDING
      ) {
        throw new Error("Friend request already exists");
      }

      // Check if there's a reverse pending request
      const reverseRequest = await this.getFriendRequest(toUserId, fromUserId);
      if (
        reverseRequest &&
        reverseRequest.status === FRIEND_REQUEST_STATUS.PENDING
      ) {
        throw new Error("This user has already sent you a friend request");
      }

      const now = new Date();
      const requestData: Omit<FriendRequest, "id"> = {
        fromUserId,
        toUserId,
        status: FRIEND_REQUEST_STATUS.PENDING,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.FRIEND_REQUESTS));
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        requestData as Record<string, unknown>
      );
      await setDoc(docRef, this.convertDatesToTimestamps(cleanedData));

      return {
        id: docRef.id,
        ...requestData,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create Friend Request");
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
            : (request.createdAt as unknown as { toDate: () => Date }).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (request.updatedAt as unknown as { toDate: () => Date }).toDate(),
      };
    } catch (error) {
      ErrorHandler.handle(error, "Get Friend Request");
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
      const constraints: QueryConstraint[] = [where("deleted", "==", false)];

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
            : (request.createdAt as unknown as { toDate: () => Date }).toDate(),
        updatedAt:
          request.updatedAt instanceof Date
            ? request.updatedAt
            : (request.updatedAt as unknown as { toDate: () => Date }).toDate(),
      }));
    } catch (error) {
      ErrorHandler.handle(error, "Get Friend Requests");
      throw error;
    }
  }

  /**
   * Accepts a friend request
   * @param requestId ID of the friend request
   * @param fromUserId ID of the user who sent the request (unused, kept for API consistency)
   * @param toUserId ID of the user who received the request (unused, kept for API consistency)
   */
  static async acceptFriendRequest(
    requestId: string,
    _fromUserId: string,
    _toUserId: string
  ): Promise<void> {
    try {
      // Update request status to accepted
      await this.updateDocument<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        requestId,
        {
          status: FRIEND_REQUEST_STATUS.ACCEPTED,
          updatedAt: new Date(),
        }
      );
    } catch (error) {
      ErrorHandler.handle(error, "Accept Friend Request");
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
          status: FRIEND_REQUEST_STATUS.DENIED,
          updatedAt: new Date(),
        }
      );
    } catch (error) {
      ErrorHandler.handle(error, "Deny Friend Request");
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
      ErrorHandler.handle(error, "Cancel Friend Request");
      throw error;
    }
  }

  // ============================================================================
  // FRIENDSHIP METHODS
  // ============================================================================

  /**
   * Gets a friendship between two users (checks for accepted friend request)
   * @param userId1 First user ID
   * @param userId2 Second user ID
   * @returns The accepted friend request if it exists, null otherwise
   */
  static async getFriendship(
    userId1: string,
    userId2: string
  ): Promise<FriendRequest | null> {
    try {
      // Check both directions since friend requests are directional
      // Check if userId1 sent a request to userId2
      const request1 = await this.getFriendRequest(userId1, userId2);
      if (
        request1 &&
        request1.status === FRIEND_REQUEST_STATUS.ACCEPTED &&
        !request1.deleted
      ) {
        return request1;
      }

      // Check if userId2 sent a request to userId1
      const request2 = await this.getFriendRequest(userId2, userId1);
      if (
        request2 &&
        request2.status === FRIEND_REQUEST_STATUS.ACCEPTED &&
        !request2.deleted
      ) {
        return request2;
      }

      return null;
    } catch (error) {
      ErrorHandler.handle(error, "Get Friendship");
      throw error;
    }
  }

  /**
   * Gets all friendships for a user (accepted friend requests)
   * @param userId ID of the user
   * @returns Array of accepted friend requests representing friendships
   */
  static async getFriendships(userId: string): Promise<FriendRequest[]> {
    try {
      // Get all friend requests for the user
      const allRequests = await this.getFriendRequests(userId);

      // Filter to only accepted requests
      const acceptedRequests = allRequests.filter(
        (req) => req.status === FRIEND_REQUEST_STATUS.ACCEPTED
      );

      return acceptedRequests;
    } catch (error) {
      ErrorHandler.handle(error, "Get Friendships");
      throw error;
    }
  }

  /**
   * Removes a friendship (deletes the accepted friend request)
   * Also marks all share requests between them as deleted and removes shared items
   * @param userId1 First user ID
   * @param userId2 Second user ID
   * @returns Count of shared collections between the users (for unfriend modal)
   */
  static async removeFriendship(
    userId1: string,
    userId2: string
  ): Promise<{ userToFriend: number; friendToUser: number }> {
    try {
      // Find the accepted friend request in either direction
      const friendship = await this.getFriendship(userId1, userId2);

      if (!friendship) {
        throw new Error("Friendship not found");
      }

      // Delete the accepted request
      await this.updateDocument<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        friendship.id,
        {
          deleted: true,
          updatedAt: new Date(),
        }
      );

      // Get all share requests between the two users
      const userToFriendRequests = await this.getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        where("fromUserId", "==", userId1),
        where("toUserId", "==", userId2),
        where("deleted", "==", false)
      );

      const friendToUserRequests = await this.getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        where("fromUserId", "==", userId2),
        where("toUserId", "==", userId1),
        where("deleted", "==", false)
      );

      // Count accepted share requests
      const userToFriendAccepted = userToFriendRequests.filter(
        (req) => req.status === "accepted"
      ).length;
      const friendToUserAccepted = friendToUserRequests.filter(
        (req) => req.status === "accepted"
      ).length;

      // Delete all share requests
      for (const shareRequest of userToFriendRequests) {
        const docRef = doc(db, DbTable.SHARE_REQUESTS, shareRequest.id);
        await deleteDoc(docRef);
      }

      for (const shareRequest of friendToUserRequests) {
        const docRef = doc(db, DbTable.SHARE_REQUESTS, shareRequest.id);
        await deleteDoc(docRef);
      }

      return {
        userToFriend: userToFriendAccepted,
        friendToUser: friendToUserAccepted,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Remove Friendship");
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
      ErrorHandler.handle(error, "Get User by Code");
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
        where("status", "==", FRIEND_REQUEST_STATUS.PENDING),
        where("deleted", "==", false)
      );

      const unsubscribe = onSnapshot(
        requestsQuery,
        (querySnapshot) => {
          const count = querySnapshot.size;
          callback(count);
        },
        (error) => {
          ErrorHandler.handle(error, "Friend Request Count Snapshot");
          callback(0);
        }
      );

      return unsubscribe;
    } catch (error) {
      ErrorHandler.handle(error, "Setup Friend Request Count Listener");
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
          ErrorHandler.handle(error, "Sent Friend Requests Snapshot");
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
          ErrorHandler.handle(error, "Received Friend Requests Snapshot");
        }
      );

      unsubscribeFunctions.push(receivedUnsubscribe);

      // Return combined unsubscribe function
      return () => {
        unsubscribeFunctions.forEach((unsub) => unsub());
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Friend Requests Listener");
      callback([]);
      return () => {};
    }
  }

  /**
   * Sets up a real-time listener for friendships (accepted friend requests)
   * @param userId ID of the user
   * @param callback Callback function that receives the array of accepted friend requests
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToFriendships(
    userId: string,
    callback: (friendships: FriendRequest[]) => void
  ): Unsubscribe {
    try {
      const unsubscribeFunctions: Unsubscribe[] = [];
      const allAcceptedRequests: FriendRequest[] = [];

      /**
       * Updates the combined list of accepted requests (friendships)
       */
      const updateFriendships = () => {
        // Filter to only accepted requests
        const accepted = allAcceptedRequests.filter(
          (req) => req.status === FRIEND_REQUEST_STATUS.ACCEPTED
        );
        callback(accepted);
      };

      // Listen for accepted requests where user is the sender
      const sentAcceptedQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("fromUserId", "==", userId),
        where("status", "==", FRIEND_REQUEST_STATUS.ACCEPTED),
        where("deleted", "==", false)
      );

      const sentUnsubscribe = onSnapshot(
        sentAcceptedQuery,
        (querySnapshot) => {
          // Remove old sent accepted requests
          const requestIds = new Set(querySnapshot.docs.map((doc) => doc.id));
          const filtered = allAcceptedRequests.filter(
            (req) => req.fromUserId !== userId || requestIds.has(req.id)
          );

          // Add/update sent accepted requests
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

          allAcceptedRequests.length = 0;
          allAcceptedRequests.push(...filtered);
          updateFriendships();
        },
        (error) => {
          ErrorHandler.handle(error, "Sent Accepted Requests Snapshot");
        }
      );

      unsubscribeFunctions.push(sentUnsubscribe);

      // Listen for accepted requests where user is the receiver
      const receivedAcceptedQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("toUserId", "==", userId),
        where("status", "==", FRIEND_REQUEST_STATUS.ACCEPTED),
        where("deleted", "==", false)
      );

      const receivedUnsubscribe = onSnapshot(
        receivedAcceptedQuery,
        (querySnapshot) => {
          // Remove old received accepted requests
          const requestIds = new Set(querySnapshot.docs.map((doc) => doc.id));
          const filtered = allAcceptedRequests.filter(
            (req) => req.toUserId !== userId || requestIds.has(req.id)
          );

          // Add/update received accepted requests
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

          allAcceptedRequests.length = 0;
          allAcceptedRequests.push(...filtered);
          updateFriendships();
        },
        (error) => {
          ErrorHandler.handle(error, "Received Accepted Requests Snapshot");
        }
      );

      unsubscribeFunctions.push(receivedUnsubscribe);

      // Return combined unsubscribe function
      return () => {
        unsubscribeFunctions.forEach((unsub) => unsub());
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Friendships Listener");
      callback([]);
      return () => {};
    }
  }

  // ============================================================================
  // SHARE REQUEST METHODS
  // ============================================================================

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
      // Verify users are friends
      const friendship = await this.getFriendship(fromUserId, toUserId);
      if (!friendship) {
        throw new Error("Users must be friends to share collections");
      }

      // Verify either listId or rankingId is provided
      if (!listId && !rankingId) {
        throw new Error("Either listId or rankingId must be provided");
      }
      if (listId && rankingId) {
        throw new Error("Cannot provide both listId and rankingId");
      }

      // Verify list or ranking exists and belongs to fromUserId
      if (listId) {
        const list = await this.getList(listId);
        if (!list) {
          throw new Error("List not found");
        }
        if (list.userId !== fromUserId) {
          throw new Error("User does not own this list");
        }
      } else if (rankingId) {
        const ranking = await this.getRanking(rankingId);
        if (!ranking) {
          throw new Error("Ranking not found");
        }
        if (ranking.userId !== fromUserId) {
          throw new Error("User does not own this ranking");
        }
      }

      // Check if share request already exists (pending or accepted)
      const existingRequest = await this.getShareRequest(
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
      // Remove undefined values before converting dates and saving to Firestore
      const cleanedData = this.removeUndefinedValues(
        requestData as Record<string, unknown>
      );
      await setDoc(docRef, this.convertDatesToTimestamps(cleanedData));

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
      const constraints = [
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

      const requests = await this.getCollection<ShareRequest>(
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
      const shareRequest = await this.getDocument<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        shareRequestId
      );

      if (!shareRequest) {
        throw new Error("Share request not found");
      }

      if (shareRequest.status !== "pending") {
        throw new Error("Share request is not pending");
      }

      // Update share request status to accepted
      await this.updateDocument<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        shareRequestId,
        {
          status: "accepted",
          updatedAt: new Date(),
        }
      );

      // If this is a ranking share request, create the recipient ranking
      if (shareRequest.rankingId && shareRequest.toUserId) {
        try {
          // Get the parent ranking
          const parentRanking = await this.getRanking(shareRequest.rankingId);
          if (parentRanking) {
            // Check if recipient ranking already exists (shouldn't happen, but be safe)
            const existingRecipientRanking = await this.getRecipientRanking(
              shareRequest.toUserId,
              shareRequest.rankingId
            );

            // Only create if it doesn't already exist
            if (!existingRecipientRanking) {
              await this.getOrCreateRecipientRanking(
                shareRequest.toUserId,
                shareRequest.rankingId,
                parentRanking
              );
            }
          }
        } catch (error) {
          // Log error but don't fail the accept operation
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
      const shareRequest = await this.getDocument<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        shareRequestId
      );

      if (!shareRequest) {
        throw new Error("Share request not found");
      }

      if (shareRequest.status !== "pending") {
        throw new Error("Share request is not pending");
      }

      await this.updateDocument<ShareRequest>(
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
      // Build query constraints to find all share requests for this item between these users
      const constraints = [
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

      // Get all share requests (could be multiple if there are pending and accepted)
      const shareRequestsQuery = query(
        collection(db, DbTable.SHARE_REQUESTS),
        ...constraints
      );
      const shareRequestsSnapshot = await getDocs(shareRequestsQuery);

      if (shareRequestsSnapshot.empty) {
        throw new Error("Share request not found");
      }

      // Check if any of the requests are accepted (to determine if we need to delete child ranking)
      const hasAcceptedRequest = shareRequestsSnapshot.docs.some(
        (doc) => doc.data().status === "accepted"
      );

      // If unsharing an accepted ranking, delete the recipient's child ranking (if it exists)
      // Only delete child ranking if at least one request was accepted (not just pending)
      if (rankingId && hasAcceptedRequest) {
        try {
          // Find the recipient ranking that has this ranking as parent
          const recipientRankingsQuery = query(
            collection(db, DbTable.RANKINGS),
            where("parentRankingId", "==", rankingId),
            where("userId", "==", toUserId),
            where("deleted", "==", false)
          );
          const recipientRankingsSnapshot = await getDocs(
            recipientRankingsQuery
          );

          // Delete all recipient rankings for this user
          const deletePromises = recipientRankingsSnapshot.docs.map(
            (docSnapshot) =>
              this.updateDocument<Ranking>(DbTable.RANKINGS, docSnapshot.id, {
                deleted: true,
                updatedAt: new Date(),
              })
          );
          await Promise.all(deletePromises);
        } catch (error) {
          // Log error but don't fail the unshare operation
          ErrorHandler.handle(error, "Delete Recipient Ranking");
        }
      }

      // Hard delete all share requests (works for both pending and accepted)
      const deletePromises = shareRequestsSnapshot.docs.map((docSnapshot) =>
        deleteDoc(doc(db, DbTable.SHARE_REQUESTS, docSnapshot.id))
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
      const requests = await this.getCollection<ShareRequest>(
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
      const requests = await this.getCollection<ShareRequest>(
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
      const requests = await this.getCollection<ShareRequest>(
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
      const requests = await this.getCollection<ShareRequest>(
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
      // Query for requests where user is recipient
      const recipientQuery = query(
        collection(db, DbTable.SHARE_REQUESTS),
        where("toUserId", "==", userId),
        where("deleted", "==", false)
      );

      // Query for requests where user is sender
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

      // Set up listener for recipient requests
      recipientUnsubscribe = onSnapshot(
        recipientQuery,
        (querySnapshot) => {
          const currentRecipientIds = new Set<string>();
          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const shareRequest = {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as ShareRequest;
            allShareRequests.set(doc.id, shareRequest);
            currentRecipientIds.add(doc.id);
          });

          // Remove documents that are no longer in recipient query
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

      // Set up listener for sender requests
      senderUnsubscribe = onSnapshot(
        senderQuery,
        (querySnapshot) => {
          const currentSenderIds = new Set<string>();
          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const shareRequest = {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as ShareRequest;
            allShareRequests.set(doc.id, shareRequest);
            currentSenderIds.add(doc.id);
          });

          // Remove documents that are no longer in sender query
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
        if (recipientUnsubscribe) {
          recipientUnsubscribe();
        }
        if (senderUnsubscribe) {
          senderUnsubscribe();
        }
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Share Requests Listener");
      callback([]);
      return () => {};
    }
  }

  // ============================================================================
  // NOTIFICATIONS
  // ============================================================================

  /**
   * Gets all notifications for a user
   */
  static async getNotifications(
    userId: string,
    ...queryConstraints: QueryConstraint[]
  ): Promise<Notification[]> {
    try {
      const baseQuery = query(
        collection(db, DbTable.NOTIFICATIONS),
        where("userId", "==", userId),
        where("deleted", "==", false),
        ...queryConstraints
      );

      const querySnapshot = await getDocs(baseQuery);
      return querySnapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: this.timestampToDate(data.createdAt),
          updatedAt: this.timestampToDate(data.updatedAt),
        } as Notification;
      });
    } catch (error) {
      ErrorHandler.handle(error, "Get Notifications");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for notifications
   */
  static subscribeToNotifications(
    userId: string,
    callback: (notifications: Notification[]) => void
  ): Unsubscribe {
    try {
      const notificationsQuery = query(
        collection(db, DbTable.NOTIFICATIONS),
        where("userId", "==", userId),
        where("deleted", "==", false)
      );

      return onSnapshot(
        notificationsQuery,
        (querySnapshot) => {
          const notifications = querySnapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              ...data,
              createdAt: this.timestampToDate(data.createdAt),
              updatedAt: this.timestampToDate(data.updatedAt),
            } as Notification;
          });
          callback(notifications);
        },
        (error) => {
          ErrorHandler.handle(error, "Notifications Snapshot");
          callback([]);
        }
      );
    } catch (error) {
      ErrorHandler.handle(error, "Setup Notifications Listener");
      callback([]);
      return () => {};
    }
  }

  /**
   * Dismisses a notification
   */
  static async dismissNotification(notificationId: string): Promise<void> {
    try {
      await this.updateDocument<Notification>(
        DbTable.NOTIFICATIONS,
        notificationId,
        {
          dismissed: true,
          updatedAt: new Date(),
        }
      );
    } catch (error) {
      ErrorHandler.handle(error, "Dismiss Notification");
      throw error;
    }
  }

  // ============================================================================
  // IMPORT REQUESTS
  // ============================================================================

  /**
   * Creates a new import request
   * @param userId User ID who requested the import
   * @param tmdbId TMDB ID of the requested item
   * @param mediaType Media type (movie or TV series)
   * @param seasonNumber Optional season number for TV series (undefined for movies or entire series)
   */
  static async createImportRequest(
    userId: string,
    tmdbId: number,
    mediaType: "movie" | "tv",
    seasonNumber?: number
  ): Promise<ImportRequest> {
    try {
      const now = new Date();
      const importRequestData: Omit<ImportRequest, "id"> = {
        userId,
        tmdbId,
        mediaType,
        ...(seasonNumber !== undefined && { seasonNumber }),
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.IMPORT_REQUESTS));
      const convertedData = this.convertDatesToTimestamps(
        importRequestData as Record<string, unknown>
      );
      await setDoc(docRef, convertedData);

      return {
        id: docRef.id,
        ...importRequestData,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create Import Request");
      throw error;
    }
  }

  /**
   * Gets all import requests for a specific tmdbId and mediaType
   */
  static async getImportRequestsByTmdbId(
    tmdbId: number,
    mediaType: "movie" | "tv"
  ): Promise<ImportRequest[]> {
    try {
      const importRequestsQuery = query(
        collection(db, DbTable.IMPORT_REQUESTS),
        where("tmdbId", "==", tmdbId),
        where("mediaType", "==", mediaType),
        where("deleted", "==", false)
      );

      const querySnapshot = await getDocs(importRequestsQuery);
      return querySnapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: this.timestampToDate(data.createdAt),
          updatedAt: this.timestampToDate(data.updatedAt),
        } as ImportRequest;
      });
    } catch (error) {
      ErrorHandler.handle(error, "Get Import Requests by TMDB ID");
      throw error;
    }
  }

  /**
   * Gets all import requests for a user
   */
  static async getImportRequestsByUserId(
    userId: string
  ): Promise<ImportRequest[]> {
    try {
      const importRequestsQuery = query(
        collection(db, DbTable.IMPORT_REQUESTS),
        where("userId", "==", userId),
        where("deleted", "==", false)
      );

      const querySnapshot = await getDocs(importRequestsQuery);
      return querySnapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: this.timestampToDate(data.createdAt),
          updatedAt: this.timestampToDate(data.updatedAt),
        } as ImportRequest;
      });
    } catch (error) {
      ErrorHandler.handle(error, "Get Import Requests by User ID");
      throw error;
    }
  }

  /**
   * Deletes an import request
   */
  static async deleteImportRequest(importRequestId: string): Promise<void> {
    try {
      await this.updateDocument<ImportRequest>(
        DbTable.IMPORT_REQUESTS,
        importRequestId,
        {
          deleted: true,
          updatedAt: new Date(),
        }
      );
    } catch (error) {
      ErrorHandler.handle(error, "Delete Import Request");
      throw error;
    }
  }

  /**
   * Deletes all import requests for a specific tmdbId and mediaType
   * Used when an item is deleted from the library
   * @param tmdbId TMDB ID of the item
   * @param mediaType Media type (movie or TV series)
   * @param seasonNumber Optional season number for TV series (if provided, only deletes requests for that season)
   */
  static async deleteImportRequestsByItem(
    tmdbId: number,
    mediaType: "movie" | "tv",
    seasonNumber: number | undefined,
    userId: string
  ): Promise<void> {
    try {
      const constraints: QueryConstraint[] = [
        where("tmdbId", "==", tmdbId),
        where("mediaType", "==", mediaType),
        where("userId", "==", userId),
        where("deleted", "==", false),
      ];

      // For TV series, if seasonNumber is provided, only delete requests for that specific season
      // If seasonNumber is undefined, delete all requests (both those with and without seasonNumber)
      if (mediaType === "tv" && seasonNumber !== undefined) {
        constraints.push(where("seasonNumber", "==", seasonNumber));
      }

      const importRequestsQuery = query(
        collection(db, DbTable.IMPORT_REQUESTS),
        ...constraints
      );

      const querySnapshot = await getDocs(importRequestsQuery);
      const deletePromises = querySnapshot.docs.map((doc) =>
        this.updateDocument<ImportRequest>(DbTable.IMPORT_REQUESTS, doc.id, {
          deleted: true,
          updatedAt: new Date(),
        })
      );

      await Promise.all(deletePromises);
    } catch (error) {
      ErrorHandler.handle(error, "Delete Import Requests by Item");
      throw error;
    }
  }

  // ============================================================================
  // ANNOUNCEMENTS
  // ============================================================================

  /**
   * Gets the active announcement
   */
  static async getActiveAnnouncement(): Promise<Announcement | null> {
    try {
      const announcementQuery = query(
        collection(db, DbTable.ANNOUNCEMENTS),
        where("active", "==", true),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(announcementQuery);

      if (querySnapshot.empty) {
        return null;
      }

      const doc = querySnapshot.docs[0];
      const data = doc.data();
      const announcement = { id: doc.id, ...data } as unknown as Announcement;

      return {
        ...announcement,
        createdAt: this.timestampToDate(announcement.createdAt),
        updatedAt: this.timestampToDate(announcement.updatedAt),
      };
    } catch (error) {
      ErrorHandler.handle(error, "Get Active Announcement");
      throw error;
    }
  }

  /**
   * Creates or updates the single announcement document
   * Ensures only one announcement document exists in the database
   */
  static async setAnnouncement(message: string): Promise<Announcement> {
    try {
      // Get all announcements (active or not, but not deleted)
      const allAnnouncementsQuery = query(
        collection(db, DbTable.ANNOUNCEMENTS),
        where("deleted", "==", false)
      );
      const allAnnouncementsSnapshot = await getDocs(allAnnouncementsQuery);

      const now = new Date();
      const announcementData: Omit<Announcement, "id"> = {
        message,
        active: true,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      if (!allAnnouncementsSnapshot.empty) {
        // Update the existing announcement document
        const existingDoc = allAnnouncementsSnapshot.docs[0];
        const existingData = existingDoc.data();
        
        await updateDoc(existingDoc.ref, {
          message,
          active: true,
          updatedAt: this.toFirestoreTimestamp(now),
          // Preserve original createdAt
          createdAt: existingData.createdAt || this.toFirestoreTimestamp(now),
        });

        return {
          id: existingDoc.id,
          ...announcementData,
          createdAt: this.timestampToDate(existingData.createdAt) || now,
        };
      } else {
        // Create the single announcement document
        const docRef = doc(collection(db, DbTable.ANNOUNCEMENTS));
        const convertedData = this.convertDatesToTimestamps(
          announcementData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);

        return {
          id: docRef.id,
          ...announcementData,
        };
      }
    } catch (error) {
      ErrorHandler.handle(error, "Set Announcement");
      throw error;
    }
  }

  /**
   * Clears the active announcement (deactivates it)
   */
  static async clearAnnouncement(): Promise<void> {
    try {
      const announcementQuery = query(
        collection(db, DbTable.ANNOUNCEMENTS),
        where("active", "==", true),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(announcementQuery);

      if (querySnapshot.empty) {
        return;
      }

      const announcementDoc = querySnapshot.docs[0];
      await updateDoc(announcementDoc.ref, {
        active: false,
        updatedAt: this.toFirestoreTimestamp(new Date()),
      });
    } catch (error) {
      ErrorHandler.handle(error, "Clear Announcement");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for the active announcement
   * @param callback Callback function that receives the announcement or null
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToAnnouncement(
    callback: (announcement: Announcement | null) => void
  ): Unsubscribe {
    try {
      const announcementQuery = query(
        collection(db, DbTable.ANNOUNCEMENTS),
        where("active", "==", true),
        where("deleted", "==", false)
      );

      const unsubscribe = onSnapshot(
        announcementQuery,
        (querySnapshot) => {
          if (querySnapshot.empty) {
            callback(null);
            return;
          }

          const doc = querySnapshot.docs[0];
          const data = doc.data();
          const announcement = { id: doc.id, ...data } as unknown as Announcement;

          const announcementWithDates: Announcement = {
            ...announcement,
            createdAt: this.timestampToDate(announcement.createdAt),
            updatedAt: this.timestampToDate(announcement.updatedAt),
          };

          callback(announcementWithDates);
        },
        (error) => {
          ErrorHandler.handle(error, "Announcement Snapshot");
          callback(null);
        }
      );

      return unsubscribe;
    } catch (error) {
      ErrorHandler.handle(error, "Setup Announcement Listener");
      callback(null);
      // Return a no-op unsubscribe function
      return () => {};
    }
  }
}
