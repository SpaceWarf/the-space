import type { User as FirebaseUser } from "firebase/auth";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FirestoreService } from "../services/firestore";
import { getMediaData } from "../services/functions";
import type { GetMediaDataResponse } from "../services/functions";
import type { FriendRequest } from "../state/friend-request";
import type { Item } from "../state/item";
import type { List } from "../state/list";
import type { Notification } from "../state/notification";
import type { SeerrMedia } from "../state/seerr";
import type { Ranking } from "../state/ranking";
import type { SavedFilter } from "../state/saved-filter";
import type { ShareRequest } from "../state/share-request";
import type { User } from "../state/user";
import { ErrorHandler } from "../utils/errorHandler";
import { clearRecentlyAddedCache } from "../utils/recentlyAddedCache";
import { DataContext } from "./DataContext";

/**
 * Data provider props
 */
type DataProviderProps = {
  children: React.ReactNode;
  /** Firebase auth user to fetch data for */
  firebaseUser: FirebaseUser | null;
};

/**
 * Data provider component
 * Fetches and manages all app data from Firestore and Seerr
 */
export function DataProvider({ children, firebaseUser }: DataProviderProps) {
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allUsersLoaded, setAllUsersLoaded] = useState<boolean>(false);

  /**
   * Derives current user data from allUsers array
   * This eliminates the need for a separate query for the current user
   */
  const userData = useMemo(() => {
    if (!firebaseUser || allUsers.length === 0) {
      return null;
    }
    return allUsers.find((u) => u.id === firebaseUser.uid) || null;
  }, [firebaseUser, allUsers]);
  const [items, setItems] = useState<Item[]>([]);
  const [itemsLoaded, setItemsLoaded] = useState<boolean>(false);
  const [lists, setLists] = useState<List[]>([]);
  const [listsLoaded, setListsLoaded] = useState<boolean>(false);
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [rankingsLoaded, setRankingsLoaded] = useState<boolean>(false);
  // Refs to store unsubscribe functions to avoid stale closures
  const itemsUnsubscribeRef = useRef<(() => void) | null>(null);
  const listsUnsubscribeRef = useRef<(() => void) | null>(null);
  const rankingsUnsubscribeRef = useRef<(() => void) | null>(null);
  // Ref to track if initial data load has been initiated
  const initialLoadInitiatedRef = useRef<boolean>(false);
  const [seerrMedia, setSeerrMedia] = useState<SeerrMedia[]>([]);
  const [seerrError, setSeerrError] = useState<string | null>(null);
  const refreshRequestRef = useRef<number>(0);
  const [seerrLoaded, setSeerrLoaded] = useState<boolean>(false);
  const [mediaRefreshVersion, setMediaRefreshVersion] = useState<number>(0);
  const mediaSessionRef = useRef<string | undefined>(firebaseUser?.uid);
  const loadedMediaUserRef = useRef<string | undefined>(undefined);
  mediaSessionRef.current = firebaseUser?.uid;
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendRequestsLoaded, setFriendRequestsLoaded] =
    useState<boolean>(false);
  const [shareRequests, setShareRequests] = useState<ShareRequest[]>([]);
  const [shareRequestsLoaded, setShareRequestsLoaded] =
    useState<boolean>(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsLoaded, setNotificationsLoaded] =
    useState<boolean>(false);
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
  const [savedFiltersLoaded, setSavedFiltersLoaded] =
    useState<boolean>(false);
  const notificationsUnsubscribeRef = useRef<(() => void) | null>(null);
  // Ref to track which import notification IDs have been processed for auto-refresh
  const processedImportNotificationIdsRef = useRef<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  /**
   * Computes loading state based on ALL data being loaded
   * Includes: allUsers, items, lists, rankings, friendRequests, savedFilters, and Seerr
   * This ensures the app doesn't render until ALL data is available
   */
  const loading = useMemo(() => {
    // If no user is authenticated, not loading
    if (!firebaseUser) {
      return false;
    }
    // Loading if any data hasn't been loaded yet
    return (
      !allUsersLoaded ||
      !itemsLoaded ||
      !listsLoaded ||
      !rankingsLoaded ||
      !friendRequestsLoaded ||
      !shareRequestsLoaded ||
      !notificationsLoaded ||
      !savedFiltersLoaded ||
      !seerrLoaded
    );
  }, [
    firebaseUser,
    allUsersLoaded,
    itemsLoaded,
    listsLoaded,
    rankingsLoaded,
    friendRequestsLoaded,
    shareRequestsLoaded,
    notificationsLoaded,
    savedFiltersLoaded,
    seerrLoaded,
  ]);

  /**
   * Fetches the shared Seerr catalog
   */
  const fetchMedia =
    useCallback(async (): Promise<GetMediaDataResponse | null> => {
      const session: string | undefined = firebaseUser?.uid;
      if (!session) return null;
      const refreshRequest: number = ++refreshRequestRef.current;
      try {
        const response = await getMediaData();
        if (mediaSessionRef.current !== session || refreshRequest !== refreshRequestRef.current) return null;

        if (!response.data.seerr.error) setSeerrMedia(response.data.seerr.items);
        setSeerrError(response.data.seerr.error);
        clearRecentlyAddedCache();
        setMediaRefreshVersion((version: number): number => version + 1);
        setSeerrLoaded(true);
        return response.data;
      } catch (err) {
        if (mediaSessionRef.current !== session || refreshRequest !== refreshRequestRef.current) return null;
        ErrorHandler.handle(err, "Seerr Data Fetching");
        setSeerrError("Media services are unavailable. Try refreshing.");
        setSeerrLoaded(true); // Mark as loaded even on error to prevent infinite retries
        return null;
      }
    }, [firebaseUser?.uid]);

  /**
   * Refreshes Seerr data
   *
   * @returns The latest media data response, or null when fetching failed
   */
  const refreshMedia =
    useCallback(async (): Promise<GetMediaDataResponse | null> => {
      return await fetchMedia();
    }, [fetchMedia]);

  /**
   * Fetches all users from Firestore
   */
  const fetchAllUsers = useCallback(async (): Promise<void> => {
    try {
      const users = await FirestoreService.getUsers().catch((err) => {
        ErrorHandler.handle(err, "All Users Fetching");
        return [];
      });

      setAllUsers(users);
      setAllUsersLoaded(true);
    } catch (err) {
      ErrorHandler.handle(err, "All Users Fetching");
      // Mark as loaded even on error to prevent infinite retries
      setAllUsersLoaded(true);
    }
  }, []);

  /**
   * Refreshes all users data
   */
  const refreshAllUsers = useCallback(async (): Promise<void> => {
    // Force refresh by resetting loaded state
    setAllUsersLoaded(false);
    await fetchAllUsers();
  }, [fetchAllUsers]);

  /**
   * Refreshes user data from Firestore (kept for backward compatibility)
   * Note: User data is now derived from allUsers, so refreshing allUsers will update userData
   */
  const refreshUserData = useCallback(async (): Promise<void> => {
    // User data is derived from allUsers, so refresh allUsers to update userData
    if (firebaseUser) {
      await fetchAllUsers();
    }
  }, [firebaseUser, fetchAllUsers]);

  /**
   * Sets up a real-time snapshot listener for items
   */
  const setupItemsListener = useCallback((userId: string): void => {
    // Clean up existing listener if any
    if (itemsUnsubscribeRef.current) {
      itemsUnsubscribeRef.current();
      itemsUnsubscribeRef.current = null;
    }

    const unsubscribe = FirestoreService.subscribeToItems(
      userId,
      (userItems: Item[]) => {
        setItems(userItems);
        setItemsLoaded(true);
      }
    );

    itemsUnsubscribeRef.current = unsubscribe;
  }, []);

  /**
   * Refreshes items from Firestore (kept for backward compatibility)
   * Note: With snapshots, this is no longer needed, but kept for API compatibility
   */
  const refreshItems = useCallback(async (): Promise<void> => {
    // With snapshots, data updates automatically, so this is a no-op
    // But we keep it for components that might call it
    if (firebaseUser && !itemsLoaded) {
      setupItemsListener(firebaseUser.uid);
    }
  }, [firebaseUser, itemsLoaded, setupItemsListener]);

  /**
   * Sets up a real-time snapshot listener for lists
   * Merges owned lists with accepted shared lists
   */
  const setupListsListener = useCallback(
    (userId: string, acceptedShareRequests: ShareRequest[]): void => {
      // Clean up existing listener if any
      if (listsUnsubscribeRef.current) {
        listsUnsubscribeRef.current();
        listsUnsubscribeRef.current = null;
      }

      const unsubscribe = FirestoreService.subscribeToLists(
        userId,
        (userLists: List[]) => {
          setLists(userLists);
          setListsLoaded(true);
        },
        acceptedShareRequests
      );

      listsUnsubscribeRef.current = unsubscribe;
    },
    []
  );

  /**
   * Derives accepted share requests from all share requests
   * Only includes requests where the user is the recipient (toUserId)
   * This prevents owned lists from appearing twice when they're shared with others
   */
  const acceptedShareRequests = useMemo(() => {
    if (!firebaseUser) {
      return [];
    }
    return shareRequests.filter(
      (req) => req.status === "accepted" && req.toUserId === firebaseUser.uid
    );
  }, [shareRequests, firebaseUser]);

  /**
   * Refreshes lists from Firestore (kept for backward compatibility)
   * Note: With snapshots, this is no longer needed, but kept for API compatibility
   */
  const refreshLists = useCallback(async (): Promise<void> => {
    // With snapshots, data updates automatically, so this is a no-op
    // But we keep it for components that might call it
    if (firebaseUser && !listsLoaded) {
      setupListsListener(firebaseUser.uid, acceptedShareRequests);
    }
  }, [firebaseUser, listsLoaded, setupListsListener, acceptedShareRequests]);

  /**
   * Sets up a real-time snapshot listener for rankings
   * Merges owned rankings with accepted shared rankings
   */
  const setupRankingsListener = useCallback(
    (userId: string, acceptedShareRequests: ShareRequest[]): void => {
      // Clean up existing listener if any
      if (rankingsUnsubscribeRef.current) {
        rankingsUnsubscribeRef.current();
        rankingsUnsubscribeRef.current = null;
      }

      const unsubscribe = FirestoreService.subscribeToRankings(
        userId,
        (userRankings: Ranking[]) => {
          setRankings(userRankings);
          setRankingsLoaded(true);
        },
        acceptedShareRequests
      );

      rankingsUnsubscribeRef.current = unsubscribe;
    },
    []
  );

  /**
   * Refreshes rankings from Firestore (kept for backward compatibility)
   * Note: With snapshots, this is no longer needed, but kept for API compatibility
   */
  const refreshRankings = useCallback(async (): Promise<void> => {
    // With snapshots, data updates automatically, so this is a no-op
    // But we keep it for components that might call it
    if (firebaseUser && !rankingsLoaded) {
      setupRankingsListener(firebaseUser.uid, acceptedShareRequests);
    }
  }, [
    firebaseUser,
    rankingsLoaded,
    setupRankingsListener,
    acceptedShareRequests,
  ]);

  /**
   * Sets up a single real-time listener for all friend requests
   * This listener is set up once on app load and shared across all components
   */
  useEffect(() => {
    if (loadedMediaUserRef.current !== firebaseUser?.uid) {
      loadedMediaUserRef.current = firebaseUser?.uid;
      initialLoadInitiatedRef.current = false;
      clearRecentlyAddedCache();
    }
    if (!firebaseUser) {
      setFriendRequests([]);
      setFriendRequestsLoaded(false);
      return;
    }

    // Set up a single listener for all friend requests (sent and received)
    // This combines what used to be 3 separate listeners into 1
    const unsubscribe = FirestoreService.subscribeToFriendRequests(
      firebaseUser.uid,
      (allRequests: FriendRequest[]) => {
        setFriendRequests(allRequests);
        setFriendRequestsLoaded(true);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [firebaseUser]);

  /**
   * Sets up a real-time listener for notifications
   */
  useEffect(() => {
    if (!firebaseUser) {
      setNotifications([]);
      setNotificationsLoaded(false);
      // Clean up existing listener if any
      if (notificationsUnsubscribeRef.current) {
        notificationsUnsubscribeRef.current();
        notificationsUnsubscribeRef.current = null;
      }
      // Clear processed notifications when user logs out
      processedImportNotificationIdsRef.current.clear();
      return;
    }

    // Set up listener for notifications
    const unsubscribe = FirestoreService.subscribeToNotifications(
      firebaseUser.uid,
      (userNotifications: Notification[]) => {
        setNotifications(userNotifications);
        setNotificationsLoaded(true);
      }
    );

    notificationsUnsubscribeRef.current = unsubscribe;

    return () => {
      if (notificationsUnsubscribeRef.current) {
        notificationsUnsubscribeRef.current();
        notificationsUnsubscribeRef.current = null;
      }
    };
  }, [firebaseUser]);

  /**
   * Sets up a real-time listener for the user's saved library filter presets
   */
  useEffect(() => {
    if (!firebaseUser) {
      setSavedFilters([]);
      setSavedFiltersLoaded(false);
      return;
    }

    // Set up listener for saved filters
    const unsubscribe = FirestoreService.subscribeToSavedFilters(
      firebaseUser.uid,
      (userSavedFilters: SavedFilter[]) => {
        setSavedFilters(userSavedFilters);
        setSavedFiltersLoaded(true);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [firebaseUser]);

  /**
   * Automatically refreshes media data when a new import notification is received
   */
  useEffect(() => {
    if (!notificationsLoaded || notifications.length === 0) {
      return;
    }

    // Find new import notifications that haven't been processed yet
    const newImportNotifications = notifications.filter(
      (notification) =>
        notification.type === "import" &&
        !notification.dismissed &&
        !processedImportNotificationIdsRef.current.has(notification.id)
    );

    // If there are new import notifications, refresh media data
    if (newImportNotifications.length > 0) {
      // Mark these notifications as processed
      newImportNotifications.forEach((notification) => {
        processedImportNotificationIdsRef.current.add(notification.id);
      });

      // Refresh media data to get the newly imported item
      refreshMedia().catch((error) => {
        ErrorHandler.handle(
          error,
          "Auto-refresh Media Data on Import Notification"
        );
      });
    }
  }, [notifications, notificationsLoaded, refreshMedia]);

  /**
   * Sets up a single real-time listener for all share requests
   * Returns all share requests (pending, accepted, denied) - filter by status in app code
   */
  useEffect(() => {
    if (!firebaseUser) {
      setShareRequests([]);
      setShareRequestsLoaded(false);
      return;
    }

    const unsubscribe = FirestoreService.subscribeToShareRequests(
      firebaseUser.uid,
      (allShareRequests: ShareRequest[]) => {
        setShareRequests(allShareRequests);
        setShareRequestsLoaded(true);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [firebaseUser]);

  /**
   * Refreshes share requests from Firestore
   */
  const refreshShareRequests = useCallback(async (): Promise<void> => {
    // With snapshots, data updates automatically, so this is a no-op
    // But we keep it for components that might call it
    if (firebaseUser && !shareRequestsLoaded) {
      // The listener will be set up automatically by the useEffect
    }
  }, [firebaseUser, shareRequestsLoaded]);

  /**
   * Sets up snapshot listeners for items, lists, and rankings
   */
  useEffect(() => {
    if (!firebaseUser) {
      // Clean up listeners when user logs out
      if (itemsUnsubscribeRef.current) {
        itemsUnsubscribeRef.current();
        itemsUnsubscribeRef.current = null;
      }
      if (listsUnsubscribeRef.current) {
        listsUnsubscribeRef.current();
        listsUnsubscribeRef.current = null;
      }
      if (rankingsUnsubscribeRef.current) {
        rankingsUnsubscribeRef.current();
        rankingsUnsubscribeRef.current = null;
      }
      setItems([]);
      setItemsLoaded(false);
      setLists([]);
      setListsLoaded(false);
      setRankings([]);
      setRankingsLoaded(false);
      return;
    }

    // Set up real-time snapshot listeners
    setupItemsListener(firebaseUser.uid);
    // Rankings listener will be set up when share requests are available (see useEffect below)

    // Cleanup function to unsubscribe when effect re-runs or component unmounts
    return () => {
      if (itemsUnsubscribeRef.current) {
        itemsUnsubscribeRef.current();
        itemsUnsubscribeRef.current = null;
      }
    };
  }, [firebaseUser, setupItemsListener]);

  /**
   * Sets up lists listener when share requests are available
   * This ensures shared lists are included when share requests are accepted
   * Only includes requests where the user is the recipient (toUserId)
   */
  useEffect(() => {
    if (!firebaseUser || !shareRequestsLoaded) {
      // Clean up listener if conditions are no longer met
      if (listsUnsubscribeRef.current) {
        listsUnsubscribeRef.current();
        listsUnsubscribeRef.current = null;
      }
      return;
    }

    // Use the memoized acceptedShareRequests which only includes requests where user is recipient
    setupListsListener(firebaseUser.uid, acceptedShareRequests);

    // Cleanup function to unsubscribe when effect re-runs or component unmounts
    return () => {
      if (listsUnsubscribeRef.current) {
        listsUnsubscribeRef.current();
        listsUnsubscribeRef.current = null;
      }
    };
  }, [
    firebaseUser,
    shareRequestsLoaded,
    acceptedShareRequests,
    setupListsListener,
  ]);

  /**
   * Sets up rankings listener when share requests are available
   * This ensures shared rankings are included when share requests are accepted
   * Only includes requests where the user is the recipient (toUserId)
   */
  useEffect(() => {
    if (!firebaseUser || !shareRequestsLoaded) {
      // Clean up listener if conditions are no longer met
      if (rankingsUnsubscribeRef.current) {
        rankingsUnsubscribeRef.current();
        rankingsUnsubscribeRef.current = null;
      }
      return;
    }

    // Use the memoized acceptedShareRequests which only includes requests where user is recipient
    setupRankingsListener(firebaseUser.uid, acceptedShareRequests);

    // Cleanup function to unsubscribe when effect re-runs or component unmounts
    return () => {
      if (rankingsUnsubscribeRef.current) {
        rankingsUnsubscribeRef.current();
        rankingsUnsubscribeRef.current = null;
      }
    };
  }, [
    firebaseUser,
    shareRequestsLoaded,
    acceptedShareRequests,
    setupRankingsListener,
  ]);

  /**
   * Loads ALL app data when Firebase user is authenticated
   * Loads all data (database + Seerr) before allowing app to render
   * Uses a ref to ensure it only runs once per user session
   */
  useEffect(() => {
    if (!firebaseUser) {
      // Clear data when user logs out or no user exists
      setAllUsers([]);
      setAllUsersLoaded(false);
      setItems([]);
      setItemsLoaded(false);
      setLists([]);
      setListsLoaded(false);
      setRankings([]);
      setRankingsLoaded(false);
      setFriendRequests([]);
      setFriendRequestsLoaded(false);
      setShareRequests([]);
      setShareRequestsLoaded(false);
      setNotifications([]);
      setNotificationsLoaded(false);
      setSeerrMedia([]);
      setSeerrError(null);
      refreshRequestRef.current++;
      setSeerrLoaded(false);
      setMediaRefreshVersion(0);
      clearRecentlyAddedCache();
      setError(null);
      initialLoadInitiatedRef.current = false;
      return;
    }

    // Only load if not already initiated to prevent duplicate queries
    if (initialLoadInitiatedRef.current) {
      return;
    }

    // Mark as initiated immediately to prevent duplicate calls
    initialLoadInitiatedRef.current = true;

    const loadAllData = async () => {
      try {
        setError(null);

        // Load ALL data before allowing app to render
        // This ensures all data is available when pages load

        // Step 0: One-time migration — backfill watchedAt on items that were
        // already watched before the attribute existed. Fire-and-forget: it
        // never blocks app load, and re-runs are no-ops once complete.
        FirestoreService.backfillWatchedAt().catch((err: unknown) => {
          ErrorHandler.handle(err, "Watched-At Migration");
        });

        // Step 1: Load all users (needed for userData)
        if (!allUsersLoaded) {
          await fetchAllUsers();
        }

        // Step 2: Load Seerr data (blocking)
        // Wait for this to complete before allowing app to render
        await fetchMedia();

        // Note: Items, lists, rankings, and friendRequests are loaded via
        // snapshot listeners which are set up in separate useEffects
        // The loading state will automatically become false once all
        // snapshot listeners have received their first data AND all
        // async fetches (users, seerr) are complete
      } catch (err) {
        const errorMessage = ErrorHandler.handle(err, "Initial Data Loading");
        setError(errorMessage);
        // Mark as loaded even on error to prevent infinite loading
        setSeerrLoaded(true);
      }
    };

    loadAllData();
  }, [firebaseUser, allUsersLoaded, fetchAllUsers, fetchMedia]);

  return (
    <DataContext.Provider
      value={{
        userData,
        allUsers,
        items,
        itemsLoaded,
        lists,
        listsLoaded,
        rankings,
        rankingsLoaded,
        seerrMedia,
        seerrError,
        seerrLoaded,
        mediaRefreshVersion,
        friendRequests,
        friendRequestsLoaded,
        shareRequests,
        shareRequestsLoaded,
        notifications,
        notificationsLoaded,
        savedFilters,
        savedFiltersLoaded,
        loading,
        error,
        refreshUserData,
        refreshItems,
        refreshLists,
        refreshRankings,
        refreshMedia,
        refreshAllUsers,
        refreshShareRequests,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}
