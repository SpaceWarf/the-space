import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { DbTable } from "../state/db";
import type { SavedFilter, SavedFilterSnapshot } from "../state/saved-filter";
import { ErrorHandler } from "../utils/errorHandler";
import {
  convertDatesToTimestamps,
  removeUndefinedValues,
  timestampToDate,
  updateDocument,
} from "./itemService";

// ============================================================================
// SAVED FILTER SERVICE
// ============================================================================

/**
 * Service for managing saved library filter presets
 */
export class SavedFilterService {
  /**
   * Sets up a real-time listener for a user's saved filters
   * @param userId ID of the user
   * @param callback Callback function that receives the saved filters array
   * @returns Unsubscribe function to stop listening
   */
  static subscribeToSavedFilters(
    userId: string,
    callback: (savedFilters: SavedFilter[]) => void
  ): Unsubscribe {
    try {
      const savedFiltersQuery = query(
        collection(db, DbTable.SAVED_FILTERS),
        where("userId", "==", userId),
        where("deleted", "==", false)
      );

      return onSnapshot(
        savedFiltersQuery,
        (querySnapshot) => {
          const savedFilters: SavedFilter[] = querySnapshot.docs.map(
            (docSnapshot) => {
              const data = docSnapshot.data();
              return {
                id: docSnapshot.id,
                ...data,
                createdAt: timestampToDate(data.createdAt),
                updatedAt: timestampToDate(data.updatedAt),
              } as SavedFilter;
            }
          );
          callback(savedFilters);
        },
        (error) => {
          ErrorHandler.handle(error, "Saved Filters Snapshot");
          callback([]);
        }
      );
    } catch (error) {
      ErrorHandler.handle(error, "Setup Saved Filters Listener");
      callback([]);
      return () => {};
    }
  }

  /**
   * Creates a new saved filter
   * @param userId ID of the owning user
   * @param name User-given name for the preset
   * @param filters Filter panel snapshot to store
   * @returns The created saved filter
   */
  static async createSavedFilter(
    userId: string,
    name: string,
    filters: SavedFilterSnapshot
  ): Promise<SavedFilter> {
    try {
      const now = new Date();
      const newSavedFilter: Omit<SavedFilter, "id"> = {
        userId,
        name,
        filters,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      };

      const docRef = doc(collection(db, DbTable.SAVED_FILTERS));
      const cleanedData = removeUndefinedValues(
        newSavedFilter as Record<string, unknown>
      );
      const convertedData = convertDatesToTimestamps(cleanedData);
      await setDoc(docRef, convertedData);

      return {
        id: docRef.id,
        ...newSavedFilter,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create Saved Filter");
      throw error;
    }
  }

  /**
   * Deletes a saved filter (soft delete)
   * @param savedFilterId ID of the saved filter to delete
   */
  static async deleteSavedFilter(savedFilterId: string): Promise<void> {
    try {
      await updateDocument<SavedFilter>(DbTable.SAVED_FILTERS, savedFilterId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      ErrorHandler.handle(error, "Delete Saved Filter");
      throw error;
    }
  }
}