import type { User as FirebaseUser } from "firebase/auth";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FirestoreService } from "../services/firestore";
import { PlexService } from "../services/plex";
import { RadarrService } from "../services/radarr";
import { SonarrService } from "../services/sonarr";
import type { FriendRequest } from "../state/friend-request";
import type { Item } from "../state/item";
import type { List } from "../state/list";
import type { PlexLibraryItem } from "../state/plex";
import type { RadarrMovie } from "../state/radarr";
import type { Ranking } from "../state/ranking";
import type { SonarrSeries } from "../state/sonarr";
import type { User } from "../state/user";
import { ErrorHandler } from "../utils/errorHandler";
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
  const [plexLibraryItems, setPlexLibraryItems] = useState<PlexLibraryItem[]>(
    []
  );
  const [plexLoaded, setPlexLoaded] = useState<boolean>(false);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendRequestsLoaded, setFriendRequestsLoaded] =
    useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Computes loading state based on ALL data being loaded
   * Includes: allUsers, items, lists, rankings, friendRequests, and Plex/Radarr/Sonarr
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
      !radarrSonarrLoaded ||
      !plexLoaded
    );
  }, [
    firebaseUser,
    allUsersLoaded,
    itemsLoaded,
    listsLoaded,
    rankingsLoaded,
    friendRequestsLoaded,
    radarrSonarrLoaded,
    plexLoaded,
  ]);

  /**
   * Fetches Radarr, Sonarr, and Plex data together
   */
  const fetchRadarrSonarr = useCallback(async (): Promise<void> => {
    try {
      const [movies, series, plexItems] = await Promise.all([
        RadarrService.getMovies().catch((err) => {
          ErrorHandler.handle(err, "Radarr Movies Fetching");
          return [];
        }),
        SonarrService.getSeries().catch((err) => {
          ErrorHandler.handle(err, "Sonarr Series Fetching");
          return [];
        }),
        PlexService.getAllLibraryMetadata().catch((err) => {
          ErrorHandler.handle(err, "Plex Library Metadata Fetching");
          return [];
        }),
      ]);

      setRadarrMovies(movies);
      setSonarrSeries(series);
      setPlexLibraryItems(plexItems);
      setRadarrSonarrLoaded(true);
      setPlexLoaded(true);
    } catch (err) {
      ErrorHandler.handle(err, "Radarr/Sonarr/Plex Data Fetching");
      setRadarrSonarrLoaded(true); // Mark as loaded even on error to prevent infinite retries
      setPlexLoaded(true);
    }
  }, []);

  /**
   * Refreshes Radarr, Sonarr, and Plex data
   */
  const refreshRadarrSonarr = useCallback(async (): Promise<void> => {
    await fetchRadarrSonarr();
  }, [fetchRadarrSonarr]);

  /**
   * Fetches Plex library metadata (kept for backward compatibility)
   */
  const fetchPlex = useCallback(async (): Promise<void> => {
    try {
      const items = await PlexService.getAllLibraryMetadata().catch((err) => {
        ErrorHandler.handle(err, "Plex Library Metadata Fetching");
        return [];
      });

      setPlexLibraryItems(items);
      setPlexLoaded(true);
    } catch (err) {
      ErrorHandler.handle(err, "Plex Data Fetching");
      setPlexLoaded(true); // Mark as loaded even on error to prevent infinite retries
    }
  }, []);

  /**
   * Refreshes Plex data
   */
  const refreshPlex = useCallback(async (): Promise<void> => {
    await fetchPlex();
  }, [fetchPlex]);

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
   */
  const setupListsListener = useCallback((userId: string): void => {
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
      }
    );

    listsUnsubscribeRef.current = unsubscribe;
  }, []);

  /**
   * Refreshes lists from Firestore (kept for backward compatibility)
   * Note: With snapshots, this is no longer needed, but kept for API compatibility
   */
  const refreshLists = useCallback(async (): Promise<void> => {
    // With snapshots, data updates automatically, so this is a no-op
    // But we keep it for components that might call it
    if (firebaseUser && !listsLoaded) {
      setupListsListener(firebaseUser.uid);
    }
  }, [firebaseUser, listsLoaded, setupListsListener]);

  /**
   * Sets up a real-time snapshot listener for rankings
   */
  const setupRankingsListener = useCallback((userId: string): void => {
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
      }
    );

    rankingsUnsubscribeRef.current = unsubscribe;
  }, []);

  /**
   * Refreshes rankings from Firestore (kept for backward compatibility)
   * Note: With snapshots, this is no longer needed, but kept for API compatibility
   */
  const refreshRankings = useCallback(async (): Promise<void> => {
    // With snapshots, data updates automatically, so this is a no-op
    // But we keep it for components that might call it
    if (firebaseUser && !rankingsLoaded) {
      setupRankingsListener(firebaseUser.uid);
    }
  }, [firebaseUser, rankingsLoaded, setupRankingsListener]);

  /**
   * Sets up a single real-time listener for all friend requests
   * This listener is set up once on app load and shared across all components
   */
  useEffect(() => {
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
    setupListsListener(firebaseUser.uid);
    setupRankingsListener(firebaseUser.uid);
  }, [
    firebaseUser,
    setupItemsListener,
    setupListsListener,
    setupRankingsListener,
  ]);

  /**
   * Loads ALL app data when Firebase user is authenticated
   * Loads all data (database + Plex/Radarr/Sonarr) before allowing app to render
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
      setRadarrMovies([]);
      setRadarrSonarrLoaded(false);
      setSonarrSeries([]);
      setPlexLibraryItems([]);
      setPlexLoaded(false);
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

        // Step 2: Load Plex, Radarr, and Sonarr data (blocking)
        // Wait for this to complete before allowing app to render
        if (!radarrSonarrLoaded || !plexLoaded) {
          await fetchRadarrSonarr();
        }

        // Note: Items, lists, rankings, and friendRequests are loaded via
        // snapshot listeners which are set up in separate useEffects
        // The loading state will automatically become false once all
        // snapshot listeners have received their first data AND all
        // async fetches (users, radarr, sonarr, plex) are complete
      } catch (err) {
        const errorMessage = ErrorHandler.handle(err, "Initial Data Loading");
        setError(errorMessage);
        // Mark as loaded even on error to prevent infinite loading
        setRadarrSonarrLoaded(true);
        setPlexLoaded(true);
      }
    };

    loadAllData();
  }, [
    firebaseUser,
    allUsersLoaded,
    fetchAllUsers,
    fetchRadarrSonarr,
  ]);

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
        plexLibraryItems,
        plexLoaded,
        friendRequests,
        friendRequestsLoaded,
        loading,
        error,
        refreshUserData,
        refreshItems,
        refreshLists,
        refreshRankings,
        refreshRadarrSonarr,
        refreshPlex,
        refreshAllUsers,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}
