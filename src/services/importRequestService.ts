import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { DbTable } from "../state/db";
import type { ImportRequest } from "../state/import-request";
import { ErrorHandler } from "../utils/errorHandler";
import {
  convertDatesToTimestamps,
  updateDocument,
  timestampToDate,
} from "./itemService";

// ============================================================================
// IMPORT REQUEST SERVICE
// ============================================================================

/**
 * Service for managing import requests
 */
export class ImportRequestService {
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
      const convertedData = convertDatesToTimestamps(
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
          createdAt: timestampToDate(data.createdAt),
          updatedAt: timestampToDate(data.updatedAt),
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
          createdAt: timestampToDate(data.createdAt),
          updatedAt: timestampToDate(data.updatedAt),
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
      await updateDocument<ImportRequest>(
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
      const constraints: import("firebase/firestore").QueryConstraint[] = [
        where("tmdbId", "==", tmdbId),
        where("mediaType", "==", mediaType),
        where("userId", "==", userId),
        where("deleted", "==", false),
      ];

      if (mediaType === "tv" && seasonNumber !== undefined) {
        constraints.push(where("seasonNumber", "==", seasonNumber));
      }

      const importRequestsQuery = query(
        collection(db, DbTable.IMPORT_REQUESTS),
        ...constraints
      );

      const querySnapshot = await getDocs(importRequestsQuery);
      const deletePromises = querySnapshot.docs.map((doc) =>
        updateDocument<ImportRequest>(DbTable.IMPORT_REQUESTS, doc.id, {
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
}
