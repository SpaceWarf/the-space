import type { User as FirebaseUser } from "firebase/auth";
import { useEffect, useState } from "react";
import { PlexService } from "../services/plex";
import { RadarrService } from "../services/radarr";
import { SonarrService } from "../services/sonarr";
import { FirestoreService } from "../services/firestore";
import type { PlexLibraryItem } from "../state/plex";
import type { RadarrMovie } from "../state/radarr";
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
  const [radarrMovies, setRadarrMovies] = useState<RadarrMovie[]>([]);
  const [sonarrSeries, setSonarrSeries] = useState<SonarrSeries[]>([]);
  const [plexLibraryItems, setPlexLibraryItems] = useState<PlexLibraryItem[]>([]);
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
  const refreshUserData = async (): Promise<void> => {
    if (firebaseUser) {
      await fetchUserData(firebaseUser.uid);
    }
  };

  /**
   * Fetches Radarr and Sonarr data
   */
  const fetchRadarrSonarr = async (): Promise<void> => {
    try {
      const [movies, series] = await Promise.all([
        RadarrService.getMovies().catch((err) => {
          console.error("Failed to fetch Radarr movies:", err);
          return [];
        }),
        SonarrService.getSeries().catch((err) => {
          console.error("Failed to fetch Sonarr series:", err);
          return [];
        }),
      ]);

      setRadarrMovies(movies);
      setSonarrSeries(series);
    } catch (err) {
      console.error("Error fetching Radarr/Sonarr data:", err);
      // Don't set error state for Radarr/Sonarr failures, just log
    }
  };

  /**
   * Refreshes Radarr and Sonarr data
   */
  const refreshRadarrSonarr = async (): Promise<void> => {
    await fetchRadarrSonarr();
  };

  /**
   * Fetches Plex library metadata
   */
  const fetchPlex = async (): Promise<void> => {
    try {
      const items = await PlexService.getAllLibraryMetadata().catch((err) => {
        console.error("Failed to fetch Plex library metadata:", err);
        return [];
      });

      setPlexLibraryItems(items);
    } catch (err) {
      console.error("Error fetching Plex data:", err);
      // Don't set error state for Plex failures, just log
    }
  };

  /**
   * Refreshes Plex data
   */
  const refreshPlex = async (): Promise<void> => {
    await fetchPlex();
  };

  /**
   * Fetches all users from Firestore
   */
  const fetchAllUsers = async (): Promise<void> => {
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
  };

  /**
   * Refreshes all users data
   */
  const refreshAllUsers = async (): Promise<void> => {
    await fetchAllUsers();
  };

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
      setLoading(false);
      setError(null);
    }
  }, [firebaseUser]);

  /**
   * Fetches Radarr, Sonarr, Plex, and all users data on app load
   */
  useEffect(() => {
    fetchRadarrSonarr();
    fetchPlex();
    fetchAllUsers();
  }, []);

  return (
    <DataContext.Provider
      value={{
        userData,
        allUsers,
        radarrMovies,
        sonarrSeries,
        plexLibraryItems,
        loading,
        error,
        refreshUserData,
        refreshRadarrSonarr,
        refreshPlex,
        refreshAllUsers,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

