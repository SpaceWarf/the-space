import {
  collection,
  getDocs,
  onSnapshot,
  query,
  Timestamp,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { DbTable } from "../state/db";
import type { Announcement } from "../state/announcement";
import type { Notification } from "../state/notification";
import { ErrorHandler } from "../utils/errorHandler";
import {
  convertDatesToTimestamps,
  updateDocument,
  timestampToDate,
} from "./itemService";

// ============================================================================
// NOTIFICATION SERVICE
// ============================================================================

/**
 * Service for managing notifications
 */
export class NotificationService {
  /**
   * Gets all notifications for a user
   */
  static async getNotifications(
    userId: string,
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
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
          createdAt: timestampToDate(data.createdAt),
          updatedAt: timestampToDate(data.updatedAt),
        } as Notification;
      });
    } catch (error) {
      ErrorHandler.handle(error, "Get Notifications");
      throw error;
    }
  }

  /**
   * Sets up a real-time listener for notifications
   * @param userId ID of the user
   * @param callback Callback function that receives the notifications array
   * @returns Unsubscribe function to stop listening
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
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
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
      await updateDocument<Notification>(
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
}

// ============================================================================
// ANNOUNCEMENT SERVICE
// ============================================================================

/**
 * Service for managing announcements
 */
export class AnnouncementService {
  /**
   * Converts a Date object to Firestore Timestamp
   */
  private static toFirestoreTimestamp(date: Date): Timestamp {
    return Timestamp.fromDate(date);
  }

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
        createdAt: timestampToDate(announcement.createdAt),
        updatedAt: timestampToDate(announcement.updatedAt),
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
      const { doc, collection, setDoc, updateDoc } = await import("firebase/firestore");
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
        const existingDoc = allAnnouncementsSnapshot.docs[0];
        const existingData = existingDoc.data();

        await updateDoc(existingDoc.ref, {
          message,
          active: true,
          updatedAt: this.toFirestoreTimestamp(now),
          createdAt: existingData.createdAt || this.toFirestoreTimestamp(now),
        });

        return {
          id: existingDoc.id,
          ...announcementData,
          createdAt: timestampToDate(existingData.createdAt) || now,
        };
      } else {
        const docRef = doc(collection(db, DbTable.ANNOUNCEMENTS));
        const convertedData = convertDatesToTimestamps(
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
      await import("firebase/firestore").then(({ updateDoc }) =>
        updateDoc(announcementDoc.ref, {
          active: false,
          updatedAt: this.toFirestoreTimestamp(new Date()),
        })
      );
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
            createdAt: timestampToDate(announcement.createdAt),
            updatedAt: timestampToDate(announcement.updatedAt),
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
      return () => {};
    }
  }
}
