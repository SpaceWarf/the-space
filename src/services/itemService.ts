import {
  collection,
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
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { DbTable } from "../state/db";
import type { Item } from "../state/item";
import type { ItemDeleteLock } from "../state/item-delete-lock";
import { ErrorHandler } from "../utils/errorHandler";
import { ImportRequestService } from "./importRequestService";

// ============================================================================
// SHARED UTILITIES (module-level functions)
// ============================================================================

/**
 * Converts a Date object to Firestore Timestamp
 * @param date Date object to convert
 * @returns Firestore Timestamp
 */
export function toFirestoreTimestamp(date: Date): Timestamp {
  return Timestamp.fromDate(date);
}

/**
 * Converts dates in an object to Firestore Timestamps
 * Recursively processes the object to convert all Date objects
 */
export function convertDatesToTimestamps<T extends Record<string, unknown>>(
  data: T
): Record<string, unknown> {
  const converted: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(data)) {
    if (value instanceof Date) {
      converted[key] = toFirestoreTimestamp(value);
    } else if (Array.isArray(value)) {
      converted[key] = value.map((item) => {
        if (item instanceof Date) return toFirestoreTimestamp(item);
        if (item && typeof item === "object")
          return convertDatesToTimestamps(item as Record<string, unknown>);
        return item;
      });
    } else if (value && typeof value === "object") {
      converted[key] = convertDatesToTimestamps(
        value as Record<string, unknown>
      );
    } else {
      converted[key] = value;
    }
  }

  return converted;
}

/**
 * Converts Firestore Timestamp to Date object
 * @param timestamp Firestore Timestamp or Date to convert
 * @returns Date object
 */
export function timestampToDate(timestamp: unknown): Date {
  if (timestamp instanceof Date) {
    return timestamp;
  }
  if (timestamp && typeof timestamp === "object" && "toDate" in timestamp) {
    return (timestamp as { toDate: () => Date }).toDate();
  }
  return new Date();
}

/**
 * Gets a single document by ID from a collection
 * @param collectionName Name of the collection
 * @param documentId ID of the document
 * @returns Document data or null
 */
export async function getDocument<T extends DocumentData>(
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
 * @param collectionName Name of the collection
 * @param queryConstraints Optional query constraints
 * @returns Array of document data
 */
export async function getCollection<T extends DocumentData>(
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
 * @param collectionName Name of the collection
 * @param documentId ID of the document
 * @param data Data to set
 */
export async function setDocument<T extends DocumentData>(
  collectionName: string,
  documentId: string,
  data: Partial<T>
): Promise<void> {
  try {
    const docRef = doc(db, collectionName, documentId);
    const cleanedData = removeUndefinedValues(
      data as Record<string, unknown>
    );
    const convertedData = convertDatesToTimestamps(cleanedData);
    await setDoc(docRef, convertedData, { merge: true });
  } catch (error) {
    ErrorHandler.handle(error, `Set Document in ${collectionName}`);
    throw error;
  }
}

/**
 * Updates a document in a collection
 * @param collectionName Name of the collection
 * @param documentId ID of the document
 * @param data Data to update
 */
export async function updateDocument<T extends DocumentData>(
  collectionName: string,
  documentId: string,
  data: Partial<T>
): Promise<void> {
  try {
    const docRef = doc(db, collectionName, documentId);
    const cleanedData = removeUndefinedValues(
      data as Record<string, unknown>
    );
    const convertedData = convertDatesToTimestamps(cleanedData);
    await updateDoc(docRef, convertedData as DocumentData);
  } catch (error) {
    ErrorHandler.handle(error, `Update Document in ${collectionName}`);
    throw error;
  }
}

/**
 * Removes undefined values from an object recursively
 * Firestore doesn't accept undefined values
 * Handles nested objects and arrays
 */
export function removeUndefinedValues<T extends Record<string, unknown>>(
  data: T
): Partial<T> {
  const cleaned: Partial<T> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      const cleanedArray = value
        .map((item) => {
          if (item === undefined) return undefined;
          if (item && typeof item === "object" && !(item instanceof Date)) {
            return removeUndefinedValues(item as Record<string, unknown>);
          }
          return item;
        })
        .filter((item) => item !== undefined);
      cleaned[key as keyof T] = cleanedArray as T[keyof T];
    } else if (
      value &&
      typeof value === "object" &&
      !(value instanceof Date)
    ) {
      cleaned[key as keyof T] = removeUndefinedValues(
        value as Record<string, unknown>
      ) as T[keyof T];
    } else {
      cleaned[key as keyof T] = value as T[keyof T];
    }
  }
  return cleaned;
}

// ============================================================================
// ITEM SERVICE
// ============================================================================

/**
 * Service for managing library items
 */
export class ItemService {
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
        return {
          ...item,
          createdAt: timestampToDate(item.createdAt),
          updatedAt: timestampToDate(item.updatedAt),
          watchedAt: item.watchedAt
            ? timestampToDate(item.watchedAt)
            : undefined,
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
            return {
              ...item,
              createdAt: timestampToDate(item.createdAt),
              updatedAt: timestampToDate(item.updatedAt),
              watchedAt: item.watchedAt
                ? timestampToDate(item.watchedAt)
                : undefined,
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
      return () => {};
    }
  }

  /**
   * Gets a single item by ID
   */
  static async getItem(itemId: string): Promise<Item | null> {
    try {
      const itemData = await getDocument<Item>(DbTable.ITEMS, itemId);

      if (itemData && !itemData.deleted) {
        return {
          ...itemData,
          createdAt: timestampToDate(itemData.createdAt),
          updatedAt: timestampToDate(itemData.updatedAt),
          watchedAt: itemData.watchedAt
            ? timestampToDate(itemData.watchedAt)
            : undefined,
        };
      }
      return null;
    } catch (error) {
      ErrorHandler.handle(error, "Get Item");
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
      // Items created directly as watched get their watchedAt stamped now
      if (itemData.status === "watched") {
        fullItemData.watchedAt = now;
      }

      const cleanedData = removeUndefinedValues(
        fullItemData as Record<string, unknown>
      );
      const convertedData = convertDatesToTimestamps(cleanedData);

      const docRef = doc(collection(db, DbTable.ITEMS));
      await setDoc(docRef, convertedData);

      if (itemData.status === "to_watch" || itemData.status === "watching") {
        await DeleteLockService.incrementDeleteLock(itemData.tmdbId);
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
      const currentItem = await getDocument<Item>(DbTable.ITEMS, itemId);
      if (!currentItem) {
        throw new Error("Item not found");
      }

      const updateData: Record<string, unknown> = {
        ...itemData,
        updatedAt: new Date(),
      };

      // Stamp watchedAt when an item transitions into the watched state;
      // re-marking an already-watched item keeps the original timestamp.
      // Clear watchedAt when an item transitions out of the watched state.
      if (itemData.status === "watched" && currentItem.status !== "watched") {
        updateData.watchedAt = new Date();
      } else if (currentItem.status === "watched" && itemData.status !== "watched") {
        updateData.watchedAt = null;
      }

      const cleanedData = removeUndefinedValues(updateData);

      await updateDocument<Item>(
        DbTable.ITEMS,
        itemId,
        cleanedData as Partial<Item>
      );

      if (itemData.status !== undefined) {
        const oldStatus = currentItem.status;
        const newStatus = itemData.status;

        if (
          oldStatus === "watched" &&
          (newStatus === "to_watch" || newStatus === "watching")
        ) {
          await DeleteLockService.incrementDeleteLock(currentItem.tmdbId);
        } else if (
          (oldStatus === "to_watch" || oldStatus === "watching") &&
          newStatus === "watched"
        ) {
          await DeleteLockService.decrementDeleteLock(currentItem.tmdbId);
        }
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
      const item = await getDocument<Item>(DbTable.ITEMS, itemId);
      if (!item) {
        throw new Error("Item not found");
      }

      if (item.status === "to_watch" || item.status === "watching") {
        await DeleteLockService.decrementDeleteLock(item.tmdbId);
      }

      await ImportRequestService.deleteImportRequestsByItem(
        item.tmdbId,
        item.mediaType,
        undefined,
        item.userId
      );

      await updateDocument<Item>(DbTable.ITEMS, itemId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      ErrorHandler.handle(error, "Delete Item");
      throw error;
    }
  }

  /**
   * One-time data migration: backfills watchedAt on items whose status is
   * already "watched" but that predate the watchedAt attribute, using the
   * item's updatedAt (its last write — when it was marked watched) so
   * historical watch data is preserved.
   * Idempotent: items that already carry watchedAt are skipped, so repeat
   * runs are no-ops and the migration self-heals across sessions.
   * @returns The number of items backfilled
   */
  static async backfillWatchedAt(): Promise<number> {
    try {
      const itemsQuery = query(
        collection(db, DbTable.ITEMS),
        where("status", "==", "watched")
      );
      const querySnapshot = await getDocs(itemsQuery);

      const pending = querySnapshot.docs.filter(
        (docSnap) => docSnap.data().watchedAt === undefined
      );
      if (pending.length === 0) {
        return 0;
      }

      // Firestore caps write batches at 500 operations; chunk to stay safe.
      for (let i = 0; i < pending.length; i += 500) {
        const batch = writeBatch(db);
        for (const docSnap of pending.slice(i, i + 500)) {
          batch.update(docSnap.ref, {
            watchedAt: docSnap.data().updatedAt,
          });
        }
        await batch.commit();
      }
      return pending.length;
    } catch (error) {
      ErrorHandler.handle(error, "Backfill Watched-At");
      throw error;
    }
  }
}

// ============================================================================
// DELETE LOCK SERVICE
// ============================================================================

/**
 * Service for managing item delete locks
 */
export class DeleteLockService {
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
        createdAt: timestampToDate(data.createdAt),
        updatedAt: timestampToDate(data.updatedAt),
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
        const convertedData = convertDatesToTimestamps(
          lockData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);
      } else {
        const lockDoc = querySnapshot.docs[0];
        await updateDoc(lockDoc.ref, {
          count: increment(1),
          updatedAt: toFirestoreTimestamp(new Date()),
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
        const convertedData = convertDatesToTimestamps(
          lockData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);
      } else {
        const lockDoc = querySnapshot.docs[0];
        await updateDoc(lockDoc.ref, {
          adminLocked,
          updatedAt: toFirestoreTimestamp(new Date()),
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
          createdAt: timestampToDate(data.createdAt),
          updatedAt: timestampToDate(data.updatedAt),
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
        return {
          ...item,
          createdAt: timestampToDate(item.createdAt),
          updatedAt: timestampToDate(item.updatedAt),
          watchedAt: item.watchedAt
            ? timestampToDate(item.watchedAt)
            : undefined,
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
        return {
          ...item,
          createdAt: timestampToDate(item.createdAt),
          updatedAt: timestampToDate(item.updatedAt),
          watchedAt: item.watchedAt
            ? timestampToDate(item.watchedAt)
            : undefined,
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
      const items = await DeleteLockService.getAllItemsByTmdbId(tmdbId);
      const count = items.filter(
        (item) => item.status === "to_watch" || item.status === "watching"
      ).length;

      const lockQuery = query(
        collection(db, DbTable.ITEM_DELETE_LOCKS),
        where("tmdbId", "==", tmdbId),
        where("deleted", "==", false)
      );
      const querySnapshot = await getDocs(lockQuery);

      if (querySnapshot.empty) {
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
        const convertedData = convertDatesToTimestamps(
          lockData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);
      } else {
        const lockDoc = querySnapshot.docs[0];
        await updateDoc(lockDoc.ref, {
          count,
          updatedAt: toFirestoreTimestamp(new Date()),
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
        const convertedData = convertDatesToTimestamps(
          lockData as Record<string, unknown>
        );
        await setDoc(docRef, convertedData);
      } else {
        const lockDoc = querySnapshot.docs[0];
        await updateDoc(lockDoc.ref, {
          count: 0,
          updatedAt: toFirestoreTimestamp(new Date()),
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
        return;
      }

      const lockDoc = querySnapshot.docs[0];
      const currentCount = lockDoc.data().count;

      if (currentCount <= 1) {
        await updateDoc(lockDoc.ref, {
          count: 0,
          updatedAt: toFirestoreTimestamp(new Date()),
        });
      } else {
        await updateDoc(lockDoc.ref, {
          count: increment(-1),
          updatedAt: toFirestoreTimestamp(new Date()),
        });
      }
    } catch (error) {
      ErrorHandler.handle(error, "Decrement Delete Lock");
      throw error;
    }
  }
}
