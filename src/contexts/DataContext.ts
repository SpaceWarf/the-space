import { createContext } from "react";
import type { FriendRequest } from "../state/friend-request";
import type { Item } from "../state/item";
import type { List } from "../state/list";
import type { Notification } from "../state/notification";
import type { GetMediaDataResponse } from "../services/functions";
import type { SeerrMedia } from "../state/seerr";
import type { Ranking } from "../state/ranking";
import type { SavedFilter } from "../state/saved-filter";
import type { ShareRequest } from "../state/share-request";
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
  /** Seerr media */
  seerrMedia: SeerrMedia[];
  seerrError: string | null;
  /** Whether Seerr data has been loaded at least once */
  seerrLoaded: boolean;
  mediaRefreshVersion: number;
  /** Per-season TV download availability from Sonarr (tmdbId → downloaded season numbers) */
  sonarrSeasons: Record<number, number[]>;
  /** Sonarr availability fetch error, if any */
  sonarrError: string | null;
  /** Whether Sonarr availability data has been loaded at least once */
  sonarrLoaded: boolean;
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
  /** User's saved library filter presets (cached, real-time updated) */
  savedFilters: SavedFilter[];
  /** Whether saved filters have been loaded at least once */
  savedFiltersLoaded: boolean;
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
  /** Function to refresh Seerr data, returning the latest data */
  refreshMedia: () => Promise<GetMediaDataResponse | null>;
  /** Function to refresh all users data */
  refreshAllUsers: () => Promise<void>;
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
  seerrMedia: [],
  seerrError: null,
  seerrLoaded: false,
  mediaRefreshVersion: 0,
  sonarrSeasons: {},
  sonarrError: null,
  sonarrLoaded: false,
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
  refreshMedia: () => Promise.resolve(null),
  refreshAllUsers: () => Promise.resolve(undefined),
  notifications: [],
  notificationsLoaded: false,
  savedFilters: [],
  savedFiltersLoaded: false,
});
