import { createContext } from "react";
import type { FriendRequest } from "../state/friend-request";
import type { Item } from "../state/item";
import type { List } from "../state/list";
import type { Notification } from "../state/notification";
import type { GetMediaDataResponse } from "../services/functions";
import type { JellyfinLibraryItem } from "../state/jellyfin";
import type { RadarrMovie, RadarrQueueItem } from "../state/radarr";
import type { Ranking } from "../state/ranking";
import type { ShareRequest } from "../state/share-request";
import type { SonarrSeries, SonarrQueueItem } from "../state/sonarr";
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
  /** User's library items (cached) */
  items: Item[];
  /** Whether items have been loaded at least once */
  itemsLoaded: boolean;
  /** User's lists (cached) */
  lists: List[];
  /** Whether lists have been loaded at least once */
  listsLoaded: boolean;
  /** User's rankings (cached) */
  rankings: Ranking[];
  /** Whether rankings have been loaded at least once */
  rankingsLoaded: boolean;
  /** Radarr movies */
  radarrMovies: RadarrMovie[];
  /** Whether Radarr/Sonarr data has been loaded at least once */
  radarrSonarrLoaded: boolean;
  /** Sonarr series */
  sonarrSeries: SonarrSeries[];
  /** Radarr download queue items */
  radarrQueue: RadarrQueueItem[];
  /** Sonarr download queue items */
  sonarrQueue: SonarrQueueItem[];
  /** Jellyfin library items */
  jellyfinLibraryItems: JellyfinLibraryItem[];
  /** Whether Jellyfin data has been loaded at least once */
  jellyfinLoaded: boolean;
  jellyfinError: string | null;
  mediaRefreshVersion: number;
  /** All friend requests for the current user (cached, real-time updated) */
  friendRequests: FriendRequest[];
  /** Whether friend requests listener has been set up */
  friendRequestsLoaded: boolean;
  /** All share requests for the current user (pending, accepted, denied) */
  shareRequests: ShareRequest[];
  /** Whether share requests listener has been set up */
  shareRequestsLoaded: boolean;
  /** All notifications for the current user */
  notifications: Notification[];
  /** Whether notifications listener has been set up */
  notificationsLoaded: boolean;
  /** Loading state for data fetching */
  loading: boolean;
  /** Error message if data fetching fails */
  error: string | null;
  /** Function to refresh user data */
  refreshUserData: () => Promise<void>;
  /** Function to refresh items */
  refreshItems: () => Promise<void>;
  /** Function to refresh lists */
  refreshLists: () => Promise<void>;
  /** Function to refresh rankings */
  refreshRankings: () => Promise<void>;
  /** Function to refresh Radarr and Sonarr data, returning the latest data */
  refreshRadarrSonarr: () => Promise<GetMediaDataResponse | null>;
  /** Function to refresh all users data */
  refreshAllUsers: () => Promise<void>;
  /** Function to refresh share requests */
  refreshShareRequests: () => Promise<void>;
}

export const DataContext = createContext<DataContextProps>({
  userData: null,
  allUsers: [],
  items: [],
  itemsLoaded: false,
  lists: [],
  listsLoaded: false,
  rankings: [],
  rankingsLoaded: false,
  radarrMovies: [],
  radarrSonarrLoaded: false,
  sonarrSeries: [],
  radarrQueue: [],
  sonarrQueue: [],
  jellyfinLibraryItems: [],
  jellyfinLoaded: false,
  jellyfinError: null,
  mediaRefreshVersion: 0,
  friendRequests: [],
  friendRequestsLoaded: false,
  shareRequests: [],
  shareRequestsLoaded: false,
  loading: true,
  error: null,
  refreshUserData: () => Promise.resolve(undefined),
  refreshItems: () => Promise.resolve(undefined),
  refreshLists: () => Promise.resolve(undefined),
  refreshRankings: () => Promise.resolve(undefined),
  refreshRadarrSonarr: () => Promise.resolve(null),
  refreshAllUsers: () => Promise.resolve(undefined),
  refreshShareRequests: () => Promise.resolve(undefined),
  notifications: [],
  notificationsLoaded: false,
});
