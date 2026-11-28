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
import { FRIEND_REQUEST_STATUS } from "../constants";
import { DbTable } from "../state/db";
import type { FriendRequest } from "../state/friend-request";
import type { ShareRequest } from "../state/share-request";
import type { User } from "../state/user";
import { generateFollowCode } from "../utils/codeGenerator";
import { ErrorHandler } from "../utils/errorHandler";
import {
  convertDatesToTimestamps,
  getCollection,
  removeUndefinedValues,
  updateDocument,
  timestampToDate,
} from "./itemService";

// ============================================================================
// USER SERVICE
// ============================================================================

/**
 * Service for managing users
 */
export class UserService {
  /**
   * Gets user data from Firestore by user ID
   */
  static async getUser(userId: string): Promise<User | null> {
    try {
      const users = await getCollection<User>(DbTable.USERS, where("__name__", "==", userId));

      if (users.length > 0) {
        const user = users[0];
        return {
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
      return () => {};
    }
  }

  /**
   * Creates or updates user data in Firestore
   */
  static async setUser(userId: string, userData: Partial<User>): Promise<void> {
    try {
      await updateDocument<User>(DbTable.USERS, userId, {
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
    ...queryConstraints: import("firebase/firestore").QueryConstraint[]
  ): Promise<User[]> {
    try {
      return await getCollection<User>(DbTable.USERS, ...queryConstraints);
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
        const isUnique = await this.isFriendCodeUnique(code);
        if (!isUnique) {
          throw new Error("The provided friend code is already in use");
        }
        friendCode = code;
      } else {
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

      const docRef = doc(db, DbTable.USERS, userId);
      const cleanedData = removeUndefinedValues(userData as Record<string, unknown>);
      await setDoc(docRef, convertDatesToTimestamps(cleanedData));

      return {
        id: userId,
        ...userData,
      };
    } catch (error) {
      ErrorHandler.handle(error, "Create User");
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
}

// ============================================================================
// FRIEND SERVICE
// ============================================================================

/**
 * Service for managing friend requests and friendships
 */
export class FriendService {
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
      const friendship = await FriendService.getFriendship(fromUserId, toUserId);
      if (friendship) {
        throw new Error("Users are already friends");
      }

      const existingRequest = await FriendService.getFriendRequest(fromUserId, toUserId);
      if (
        existingRequest &&
        existingRequest.status === FRIEND_REQUEST_STATUS.PENDING
      ) {
        throw new Error("Friend request already exists");
      }

      const reverseRequest = await FriendService.getFriendRequest(toUserId, fromUserId);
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
      const cleanedData = removeUndefinedValues(requestData as Record<string, unknown>);
      await setDoc(docRef, convertDatesToTimestamps(cleanedData));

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
      const requests = await getCollection<FriendRequest>(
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
      const constraints: import("firebase/firestore").QueryConstraint[] = [where("deleted", "==", false)];

      if (status) {
        constraints.push(where("status", "==", status));
      }

      const sentRequests = await getCollection<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        where("fromUserId", "==", userId),
        ...constraints
      );

      const receivedRequests = await getCollection<FriendRequest>(
        DbTable.FRIEND_REQUESTS,
        where("toUserId", "==", userId),
        ...constraints
      );

      const allRequests = [...sentRequests, ...receivedRequests];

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
   * @param _fromUserId ID of the user who sent the request (unused, kept for API consistency)
   * @param _toUserId ID of the user who received the request (unused, kept for API consistency)
   */
  static async acceptFriendRequest(
    requestId: string,
    _fromUserId: string,
    _toUserId: string
  ): Promise<void> {
    try {
      await updateDocument<FriendRequest>(DbTable.FRIEND_REQUESTS, requestId, {
        status: FRIEND_REQUEST_STATUS.ACCEPTED,
        updatedAt: new Date(),
      });
    } catch (error) {
      ErrorHandler.handle(error, "Accept Friend Request");
      throw error;
    }
  }

  /**
   * Denies a friend request
   * @param requestId ID of the friend request
   * @param _fromUserId ID of the user who sent the request (unused, kept for API consistency)
   * @param _toUserId ID of the user who received the request (unused, kept for API consistency)
   */
  static async denyFriendRequest(
    requestId: string,
    _fromUserId: string,
    _toUserId: string
  ): Promise<void> {
    try {
      await updateDocument<FriendRequest>(DbTable.FRIEND_REQUESTS, requestId, {
        status: FRIEND_REQUEST_STATUS.DENIED,
        updatedAt: new Date(),
      });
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
      await updateDocument<FriendRequest>(DbTable.FRIEND_REQUESTS, requestId, {
        deleted: true,
        updatedAt: new Date(),
      });
    } catch (error) {
      ErrorHandler.handle(error, "Cancel Friend Request");
      throw error;
    }
  }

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
      const request1 = await FriendService.getFriendRequest(userId1, userId2);
      if (
        request1 &&
        request1.status === FRIEND_REQUEST_STATUS.ACCEPTED &&
        !request1.deleted
      ) {
        return request1;
      }

      const request2 = await FriendService.getFriendRequest(userId2, userId1);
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
      const allRequests = await FriendService.getFriendRequests(userId);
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
      const friendship = await FriendService.getFriendship(userId1, userId2);

      if (!friendship) {
        throw new Error("Friendship not found");
      }

      await updateDocument<FriendRequest>(DbTable.FRIEND_REQUESTS, friendship.id, {
        deleted: true,
        updatedAt: new Date(),
      });

      const userToFriendRequests = await getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        where("fromUserId", "==", userId1),
        where("toUserId", "==", userId2),
        where("deleted", "==", false)
      );

      const friendToUserRequests = await getCollection<ShareRequest>(
        DbTable.SHARE_REQUESTS,
        where("fromUserId", "==", userId2),
        where("toUserId", "==", userId1),
        where("deleted", "==", false)
      );

      const userToFriendAccepted = userToFriendRequests.filter(
        (req) => req.status === "accepted"
      ).length;
      const friendToUserAccepted = friendToUserRequests.filter(
        (req) => req.status === "accepted"
      ).length;

      for (const shareRequest of userToFriendRequests) {
        await deleteShareRequest(shareRequest.id);
      }

      for (const shareRequest of friendToUserRequests) {
        await deleteShareRequest(shareRequest.id);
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

      const updateRequests = () => {
        callback([...allRequests]);
      };

      const sentQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("fromUserId", "==", userId),
        where("deleted", "==", false)
      );

      const sentUnsubscribe = onSnapshot(
        sentQuery,
        (querySnapshot) => {
          const sentRequestIds = new Set(
            querySnapshot.docs.map((doc) => doc.id)
          );
          const filtered = allRequests.filter(
            (req) => req.fromUserId !== userId || sentRequestIds.has(req.id)
          );

          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const request = {
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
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

      const receivedQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("toUserId", "==", userId),
        where("deleted", "==", false)
      );

      const receivedUnsubscribe = onSnapshot(
        receivedQuery,
        (querySnapshot) => {
          const receivedRequestIds = new Set(
            querySnapshot.docs.map((doc) => doc.id)
          );
          const filtered = allRequests.filter(
            (req) => req.toUserId !== userId || receivedRequestIds.has(req.id)
          );

          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const request = {
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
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

      const updateFriendships = () => {
        const accepted = allAcceptedRequests.filter(
          (req) => req.status === FRIEND_REQUEST_STATUS.ACCEPTED
        );
        callback(accepted);
      };

      const sentAcceptedQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("fromUserId", "==", userId),
        where("status", "==", FRIEND_REQUEST_STATUS.ACCEPTED),
        where("deleted", "==", false)
      );

      const sentUnsubscribe = onSnapshot(
        sentAcceptedQuery,
        (querySnapshot) => {
          const requestIds = new Set(querySnapshot.docs.map((doc) => doc.id));
          const filtered = allAcceptedRequests.filter(
            (req) => req.fromUserId !== userId || requestIds.has(req.id)
          );

          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const request = {
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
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

      const receivedAcceptedQuery = query(
        collection(db, DbTable.FRIEND_REQUESTS),
        where("toUserId", "==", userId),
        where("status", "==", FRIEND_REQUEST_STATUS.ACCEPTED),
        where("deleted", "==", false)
      );

      const receivedUnsubscribe = onSnapshot(
        receivedAcceptedQuery,
        (querySnapshot) => {
          const requestIds = new Set(querySnapshot.docs.map((doc) => doc.id));
          const filtered = allAcceptedRequests.filter(
            (req) => req.toUserId !== userId || requestIds.has(req.id)
          );

          querySnapshot.docs.forEach((doc) => {
            const data = doc.data();
            const request = {
              id: doc.id,
              ...data,
              createdAt: timestampToDate(data.createdAt),
              updatedAt: timestampToDate(data.updatedAt),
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

      return () => {
        unsubscribeFunctions.forEach((unsub) => unsub());
      };
    } catch (error) {
      ErrorHandler.handle(error, "Setup Friendships Listener");
      callback([]);
      return () => {};
    }
  }
}

/**
 * Helper to delete a share request document by ID
 */
async function deleteShareRequest(shareRequestId: string): Promise<void> {
  const { deleteDoc, doc } = await import("firebase/firestore");
  await deleteDoc(doc(db, DbTable.SHARE_REQUESTS, shareRequestId));
}
