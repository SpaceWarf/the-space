import type { User as FirebaseUser } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
import { PlexService } from "../services/plex";
import { RadarrService } from "../services/radarr";
import { SonarrService } from "../services/sonarr";
import { FirestoreService } from "../services/firestore";
import type { FriendRequest } from "../state/friend-request";
import type { Item } from "../state/item";
import type { List } from "../state/list";
import type { PlexLibraryItem } from "../state/plex";
import type { RadarrMovie } from "../state/radarr";
import type { Ranking } from "../state/ranking";
import type { SonarrSeries } from "../state/sonarr";
import type { User } from "../state/user";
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
export function DataProvider({
  children,
  firebaseUser,
}: DataProviderProps) {
  const [userData, setUserData] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [itemsLoaded, setItemsLoaded] = useState<boolean>(false);
  const [lists, setLists] = useState<List[]>([]);
  const [listsLoaded, setListsLoaded] = useState<boolean>(false);
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [rankingsLoaded, setRankingsLoaded] = useState<boolean>(false);
  const [radarrMovies, setRadarrMovies] = useState<RadarrMovie[]>([]);
  const [radarrSonarrLoaded, setRadarrSonarrLoaded] = useState<boolean>(false);
  const [sonarrSeries, setSonarrSeries] = useState<SonarrSeries[]>([]);
  const [plexLibraryItems, setPlexLibraryItems] = useState<PlexLibraryItem[]>([]);
  const [plexLoaded, setPlexLoaded] = useState<boolean>(false);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendRequestsLoaded, setFriendRequestsLoaded] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetches user data from Firestore
   */
  const fetchUserData = async (userId: string): Promise<void> => {
    try {
      setLoading(true);
      setError(null);

      const user = await FirestoreService.getUser(userId);

      if (user) {
        setUserData(user);
      } else {
        setError("User data not found");
        setUserData(null);
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch user data";
      setError(errorMessage);
      setUserData(null);
      console.error("Error fetching user data:", err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Refreshes user data from Firestore
   */
  const refreshUserData = useCallback(async (): Promise<void> => {
    if (firebaseUser) {
      await fetchUserData(firebaseUser.uid);
    }
  }, [firebaseUser]);

  /**
   * Fetches Radarr, Sonarr, and Plex data together
   */
  const fetchRadarrSonarr = useCallback(async (): Promise<void> => {
    try {
      const [movies, series, plexItems] = await Promise.all([
        RadarrService.getMovies().catch((err) => {
          console.error("Failed to fetch Radarr movies:", err);
          return [];
        }),
        SonarrService.getSeries().catch((err) => {
          console.error("Failed to fetch Sonarr series:", err);
          return [];
        }),
        PlexService.getAllLibraryMetadata().catch((err) => {
          console.error("Failed to fetch Plex library metadata:", err);
          return [];
        }),
      ]);

      setRadarrMovies(movies);
      setSonarrSeries(series);
      setPlexLibraryItems(plexItems);
      setRadarrSonarrLoaded(true);
      setPlexLoaded(true);
    } catch (err) {
      console.error("Error fetching Radarr/Sonarr/Plex data:", err);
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
        console.error("Failed to fetch Plex library metadata:", err);
        return [];
      });

      setPlexLibraryItems(items);
      setPlexLoaded(true);
    } catch (err) {
      console.error("Error fetching Plex data:", err);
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
        console.error("Failed to fetch all users:", err);
        return [];
      });

      setAllUsers(users);
    } catch (err) {
      console.error("Error fetching all users:", err);
      // Don't set error state for user list failures, just log
    }
  }, []);

  /**
   * Refreshes all users data
   */
  const refreshAllUsers = useCallback(async (): Promise<void> => {
    await fetchAllUsers();
  }, [fetchAllUsers]);

  /**
   * Fetches items from Firestore
   */
  const fetchItems = useCallback(async (userId: string): Promise<void> => {
    try {
      const userItems = await FirestoreService.getItems(userId);
      setItems(userItems);
      setItemsLoaded(true);
    } catch (err) {
      console.error("Error fetching items:", err);
      setItemsLoaded(true); // Mark as loaded even on error to prevent infinite retries
    }
  }, []);

  /**
   * Refreshes items from Firestore
   */
  const refreshItems = useCallback(async (): Promise<void> => {
    if (firebaseUser) {
      await fetchItems(firebaseUser.uid);
    }
  }, [firebaseUser, fetchItems]);

  /**
   * Fetches lists from Firestore
   */
  const fetchLists = useCallback(async (userId: string): Promise<void> => {
    try {
      const userLists = await FirestoreService.getLists(userId);
      setLists(userLists);
      setListsLoaded(true);
    } catch (err) {
      console.error("Error fetching lists:", err);
      setListsLoaded(true); // Mark as loaded even on error to prevent infinite retries
    }
  }, []);

  /**
   * Refreshes lists from Firestore
   */
  const refreshLists = useCallback(async (): Promise<void> => {
    if (firebaseUser) {
      await fetchLists(firebaseUser.uid);
    }
  }, [firebaseUser, fetchLists]);

  /**
   * Fetches rankings from Firestore
   */
  const fetchRankings = useCallback(async (userId: string): Promise<void> => {
    try {
      const userRankings = await FirestoreService.getRankings(userId);
      setRankings(userRankings);
      setRankingsLoaded(true);
    } catch (err) {
      console.error("Error fetching rankings:", err);
      setRankingsLoaded(true); // Mark as loaded even on error to prevent infinite retries
    }
  }, []);

  /**
   * Refreshes rankings from Firestore
   */
  const refreshRankings = useCallback(async (): Promise<void> => {
    if (firebaseUser) {
      await fetchRankings(firebaseUser.uid);
    }
  }, [firebaseUser, fetchRankings]);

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
   * Fetches user data when Firebase user changes
   */
  useEffect(() => {
    if (firebaseUser) {
      // Keep loading true until user data is fetched
      setLoading(true);
      fetchUserData(firebaseUser.uid);
    } else {
      // Clear data when user logs out or no user exists
      setUserData(null);
      setItems([]);
      setItemsLoaded(false);
      setLists([]);
      setListsLoaded(false);
      setRankings([]);
      setRankingsLoaded(false);
      setFriendRequests([]);
      setFriendRequestsLoaded(false);
      setLoading(false);
      setError(null);
    }
  }, [firebaseUser]);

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

