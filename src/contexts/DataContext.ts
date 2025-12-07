import { createContext } from "react";
import type { PlexLibraryItem } from "../state/plex";
import type { RadarrMovie } from "../state/radarr";
import type { SonarrSeries } from "../state/sonarr";
import type { User } from "../state/user";

/**
 * Data context props interface
 * Contains all loaded app data
 */
export interface DataContextProps {
  /** Current user data from Firestore */
  userData: User | null;
  /** All users from Firestore */
  allUsers: User[];
  /** Radarr movies */
  radarrMovies: RadarrMovie[];
  /** Sonarr series */
  sonarrSeries: SonarrSeries[];
  /** Plex library items */
  plexLibraryItems: PlexLibraryItem[];
  /** Loading state for data fetching */
  loading: boolean;
  /** Error message if data fetching fails */
  error: string | null;
  /** Function to refresh user data */
  refreshUserData: () => Promise<void>;
  /** Function to refresh Radarr and Sonarr data */
  refreshRadarrSonarr: () => Promise<void>;
  /** Function to refresh Plex data */
  refreshPlex: () => Promise<void>;
  /** Function to refresh all users data */
  refreshAllUsers: () => Promise<void>;
}

export const DataContext = createContext<DataContextProps>({
  userData: null,
  allUsers: [],
  radarrMovies: [],
  sonarrSeries: [],
  plexLibraryItems: [],
  loading: true,
  error: null,
  refreshUserData: () => Promise.resolve(undefined),
  refreshRadarrSonarr: () => Promise.resolve(undefined),
  refreshPlex: () => Promise.resolve(undefined),
  refreshAllUsers: () => Promise.resolve(undefined),
});

