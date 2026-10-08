import type { User as FirebaseUser } from "firebase/auth";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FirestoreService } from "../services/firestore";
import { getMediaData } from "../services/functions";
import type { GetMediaDataResponse } from "../services/functions";
import type { FriendRequest } from "../state/friend-request";
import type { Item } from "../state/item";
import type { List } from "../state/list";
import type { Notification } from "../state/notification";
import type { JellyfinLibraryItem } from "../state/jellyfin";
import type { RadarrMovie, RadarrQueueItem } from "../state/radarr";
import type { Ranking } from "../state/ranking";
import type { ShareRequest } from "../state/share-request";
import type { SonarrSeries, SonarrQueueItem } from "../state/sonarr";
import type { User } from "../state/user";
import { ErrorHandler } from "../utils/errorHandler";
import { clearJellyfinCaches } from "../utils/jellyfinCache";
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
 * Fetches and manages all app data from Firestore, Radarr, and Sonarr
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
  const [radarrMovies, setRadarrMovies] = useState<RadarrMovie[]>([]);
  const [radarrSonarrLoaded, setRadarrSonarrLoaded] = useState<boolean>(false);
  const [sonarrSeries, setSonarrSeries] = useState<SonarrSeries[]>([]);
  const [radarrQueue, setRadarrQueue] = useState<RadarrQueueItem[]>([]);
  const [sonarrQueue, setSonarrQueue] = useState<SonarrQueueItem[]>([]);
  const [jellyfinLibraryItems, setJellyfinLibraryItems] = useState<JellyfinLibraryItem[]>(
    []
  );
  const [jellyfinLoaded, setJellyfinLoaded] = useState<boolean>(false);
  const [jellyfinError, setJellyfinError] = useState<string | null>(null);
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
  const notificationsUnsubscribeRef = useRef<(() => void) | null>(null);
  // Ref to track which import notification IDs have been processed for auto-refresh
  const processedImportNotificationIdsRef = useRef<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  /**
   * Computes loading state based on ALL data being loaded
   * Includes: allUsers, items, lists, rankings, friendRequests, and Jellyfin/Radarr/Sonarr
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
      !radarrSonarrLoaded ||
      !jellyfinLoaded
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
    radarrSonarrLoaded,
    jellyfinLoaded,
  ]);

  /**
   * Fetches Radarr, Sonarr, and Jellyfin data together using a single call
   */
  const fetchRadarrSonarr =
    useCallback(async (): Promise<GetMediaDataResponse | null> => {
      const session: string | undefined = firebaseUser?.uid;
      if (!session) return null;
      try {
        const response = await getMediaData();
        if (mediaSessionRef.current !== session) return null;

        setRadarrMovies(response.data.radarr);
        setSonarrSeries(response.data.sonarr);
        setRadarrQueue(response.data.radarrQueue);
        setSonarrQueue(response.data.sonarrQueue);
        if (!response.data.jellyfin.error) setJellyfinLibraryItems(response.data.jellyfin.items);
        setJellyfinError(response.data.jellyfin.error);
        clearJellyfinCaches();
        setMediaRefreshVersion((version: number): number => version + 1);
        setRadarrSonarrLoaded(true);
        setJellyfinLoaded(true);
        return response.data;
      } catch (err) {
        if (mediaSessionRef.current !== session) return null;
        ErrorHandler.handle(err, "Radarr/Sonarr/Jellyfin Data Fetching");
        setJellyfinError("Media services are unavailable. Try refreshing.");
        setRadarrSonarrLoaded(true); // Mark as loaded even on error to prevent infinite retries
        setJellyfinLoaded(true);
        return null;
      }
    }, [firebaseUser?.uid]);

  /**
   * Refreshes Radarr, Sonarr, and Jellyfin data
   *
   * @returns The latest media data response, or null when fetching failed
   */
  const refreshRadarrSonarr =
    useCallback(async (): Promise<GetMediaDataResponse | null> => {
      return await fetchRadarrSonarr();
    }, [fetchRadarrSonarr]);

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
      setJellyfinLibraryItems([]);
      setJellyfinError(null);
      setJellyfinLoaded(false);
      clearJellyfinCaches();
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
      refreshRadarrSonarr().catch((error) => {
        ErrorHandler.handle(
          error,
          "Auto-refresh Media Data on Import Notification"
        );
      });
    }
  }, [notifications, notificationsLoaded, refreshRadarrSonarr]);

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
   * Loads all data (database + Jellyfin/Radarr/Sonarr) before allowing app to render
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
      setRadarrMovies([]);
      setRadarrSonarrLoaded(false);
      setSonarrSeries([]);
      setJellyfinLibraryItems([]);
      setJellyfinLoaded(false);
      setJellyfinError(null);
      setMediaRefreshVersion(0);
      clearJellyfinCaches();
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

        // Step 1: Load all users (needed for userData)
        if (!allUsersLoaded) {
          await fetchAllUsers();
        }

        // Step 2: Load Jellyfin, Radarr, and Sonarr data (blocking)
        // Wait for this to complete before allowing app to render
        await fetchRadarrSonarr();

        // Note: Items, lists, rankings, and friendRequests are loaded via
        // snapshot listeners which are set up in separate useEffects
        // The loading state will automatically become false once all
        // snapshot listeners have received their first data AND all
        // async fetches (users, radarr, sonarr, jellyfin) are complete
      } catch (err) {
        const errorMessage = ErrorHandler.handle(err, "Initial Data Loading");
        setError(errorMessage);
        // Mark as loaded even on error to prevent infinite loading
        setRadarrSonarrLoaded(true);
        setJellyfinLoaded(true);
      }
    };

    loadAllData();
  }, [firebaseUser, allUsersLoaded, fetchAllUsers, fetchRadarrSonarr]);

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
        radarrMovies,
        radarrSonarrLoaded,
        sonarrSeries,
        radarrQueue,
        sonarrQueue,
        jellyfinLibraryItems,
        jellyfinLoaded,
        jellyfinError,
        mediaRefreshVersion,
        friendRequests,
        friendRequestsLoaded,
        shareRequests,
        shareRequestsLoaded,
        notifications,
        notificationsLoaded,
        loading,
        error,
        refreshUserData,
        refreshItems,
        refreshLists,
        refreshRankings,
        refreshRadarrSonarr,
        refreshAllUsers,
        refreshShareRequests,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}
