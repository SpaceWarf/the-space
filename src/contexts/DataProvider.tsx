import type { User as FirebaseUser } from "firebase/auth";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLiveCollection } from "../hooks/useLiveCollection";
import { FirestoreService } from "../services/firestore";
import { getMediaData, getSonarrAvailability } from "../services/functions";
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
 * Fetches and manages all app data from Firestore and Seerr.
 *
 * The eight Firestore-backed collections are live snapshot subscriptions owned
 * by the shared `useLiveCollection` factory hook (one effect per source:
 * subscribe on user, unsubscribe on logout/unmount, clear data on logout).
 * Seerr is the outlier: it is a one-shot fetch, not a listener, so it keeps its
 * own session-ref + request-counter style (see `fetchMedia`).
 */
export function DataProvider({ children, firebaseUser }: DataProviderProps) {
  const userId = firebaseUser?.uid ?? null;

  // ───────────────────────────────────────────────────────────────────────────
  // Live Firestore collections (one factory hook each)
  // ───────────────────────────────────────────────────────────────────────────
  const itemsCollection = useLiveCollection<Item>(
    FirestoreService.subscribeToItems,
    userId
  );
  const friendRequestsCollection = useLiveCollection<FriendRequest>(
    FirestoreService.subscribeToFriendRequests,
    userId
  );
  const shareRequestsCollection = useLiveCollection<ShareRequest>(
    FirestoreService.subscribeToShareRequests,
    userId
  );
  const notificationsCollection = useLiveCollection<Notification>(
    FirestoreService.subscribeToNotifications,
    userId
  );
  const savedFiltersCollection = useLiveCollection<SavedFilter>(
    FirestoreService.subscribeToSavedFilters,
    userId
  );

  // The lists and rankings listeners merge owned entities with entities shared
  // with the current user. The share-merge input (the accepted share-request
  // id set) is memoized by content: unrelated share-request changes (a denial,
  // a pending update, another user's request) no longer tear down and
  // re-subscribe two Firestore listeners app-wide. Only an actual change to
  // the accepted set re-subscribes — which is required, because the service
  // establishes document listeners for the shared ids at subscribe time.
  //
  // The listeners also start only once the share-request snapshot has arrived
  // (matching the old `shareRequestsLoaded` gate), so shared entities are
  // present from the first snapshot instead of arriving in a second pass.
  const acceptedShareRequestsRef = useRef<ShareRequest[]>([]);

  const acceptedShareRequests = useMemo(() => {
    if (!firebaseUser) {
      return [];
    }
    return shareRequestsCollection.data.filter(
      (req) => req.status === "accepted" && req.toUserId === firebaseUser.uid
    );
  }, [shareRequestsCollection.data, firebaseUser]);

  acceptedShareRequestsRef.current = acceptedShareRequests;

  // Content-derived subscription key: changes only when the accepted set does.
  const acceptedShareKey = useMemo(
    () =>
      acceptedShareRequests
        .map((req) => req.id)
        .sort()
        .join(","),
    [acceptedShareRequests]
  );

  const subscribeToLists = useCallback(
    (id: string, onData: (lists: List[]) => void) =>
      FirestoreService.subscribeToLists(
        id,
        onData,
        acceptedShareRequestsRef.current
      ),
    []
  );
  const subscribeToRankings = useCallback(
    (id: string, onData: (rankings: Ranking[]) => void) =>
      FirestoreService.subscribeToRankings(
        id,
        onData,
        acceptedShareRequestsRef.current
      ),
    []
  );

  // Share-gated user id: null until the share-request snapshot arrives, so the
  // merged listeners start with the accepted set already in hand.
  const shareGatedUserId = shareRequestsCollection.loaded ? userId : null;

  const listsCollection = useLiveCollection<List>(
    subscribeToLists,
    shareGatedUserId,
    acceptedShareKey
  );
  const rankingsCollection = useLiveCollection<Ranking>(
    subscribeToRankings,
    shareGatedUserId,
    acceptedShareKey
  );

  // ───────────────────────────────────────────────────────────────────────────
  // Derived state
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Derives current user data from allUsers array
   * This eliminates the need for a separate query for the current user
   */
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allUsersLoaded, setAllUsersLoaded] = useState<boolean>(false);
  const userData = useMemo(() => {
    if (!firebaseUser || allUsers.length === 0) {
      return null;
    }
    return allUsers.find((u) => u.id === firebaseUser.uid) || null;
  }, [firebaseUser, allUsers]);

  // ───────────────────────────────────────────────────────────────────────────
  // Seerr (one-shot fetch — the outlier; see fetchMedia)
  // ───────────────────────────────────────────────────────────────────────────
  const [seerrMedia, setSeerrMedia] = useState<SeerrMedia[]>([]);
  const [seerrError, setSeerrError] = useState<string | null>(null);
  const [seerrLoaded, setSeerrLoaded] = useState<boolean>(false);
  const [mediaRefreshVersion, setMediaRefreshVersion] = useState<number>(0);
  // Sonarr per-season availability rides along with the Seerr fetch (same
  // session guards). It is an independent source: one failing must not discard
  // the other, so each fetch converts its own failure into a sentinel.
  const [sonarrSeasons, setSonarrSeasons] = useState<Record<number, number[]>>(
    {}
  );
  const [sonarrError, setSonarrError] = useState<string | null>(null);
  const [sonarrLoaded, setSonarrLoaded] = useState<boolean>(false);
  const refreshRequestRef = useRef<number>(0);
  const mediaSessionRef = useRef<string | undefined>(firebaseUser?.uid);
  const loadedMediaUserRef = useRef<string | undefined>(undefined);
  mediaSessionRef.current = firebaseUser?.uid;

  /**
   * Fetches the shared Seerr catalog.
   *
   * Seerr is a fetch, not a snapshot listener: it has no onSnapshot stream to
   * subscribe to, so it keeps the session-ref + request-counter style that
   * guards against stale responses across logins and rapid refreshes. The
   * Firestore collections use `useLiveCollection` instead.
   */
  const fetchMedia = useCallback(async (): Promise<GetMediaDataResponse | null> => {
    const session: string | undefined = firebaseUser?.uid;
    if (!session) return null;
    const refreshRequest: number = ++refreshRequestRef.current;
    const [seerrResult, availability] = await Promise.all([
      getMediaData().catch((error: unknown): { error: unknown } => ({ error })),
      getSonarrAvailability().catch((): null => null),
    ]);
    if (mediaSessionRef.current !== session || refreshRequest !== refreshRequestRef.current) return null;

    // Sonarr availability first: it is independent of the Seerr result, so it
    // is applied even when the Seerr fetch failed.
    if (availability && !availability.error) {
      const seasonsByTmdbId: Record<number, number[]> = {};
      for (const entry of availability.items) {
        seasonsByTmdbId[entry.tmdbId] = entry.seasons;
      }
      setSonarrSeasons(seasonsByTmdbId);
      setSonarrError(null);
    } else {
      setSonarrError(
        "Season availability is unavailable. Season indicators may be stale."
      );
    }
    setSonarrLoaded(true);

    if ("error" in seerrResult) {
      ErrorHandler.handle(seerrResult.error, "Seerr Data Fetching");
      setSeerrError("Media services are unavailable. Try refreshing.");
      setSeerrLoaded(true); // Mark as loaded even on error to prevent infinite retries
      return null;
    }

    const response = seerrResult;
    if (!response.data.seerr.error) setSeerrMedia(response.data.seerr.items);
    setSeerrError(response.data.seerr.error);
    clearRecentlyAddedCache();
    setMediaRefreshVersion((version: number): number => version + 1);
    setSeerrLoaded(true);
    return response.data;
  }, [firebaseUser?.uid]);

  /**
   * Refreshes Seerr data
   *
   * @returns The latest media data response, or null when fetching failed
   */
  const refreshMedia = useCallback(async (): Promise<GetMediaDataResponse | null> => {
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
   * Refresh functions for the live collections. With snapshot listeners the
   * data updates automatically, so these are intentional no-ops kept for API
   * compatibility (callers await them after writes; the listener delivers the
   * new snapshot). `refreshShareRequests` was an empty if-block with no call
   * sites and has been removed from the context type.
   */
  const refreshItems = useCallback(async (): Promise<void> => {}, []);
  const refreshLists = useCallback(async (): Promise<void> => {}, []);
  const refreshRankings = useCallback(async (): Promise<void> => {}, []);

  // ───────────────────────────────────────────────────────────────────────────
  // Logout reset (one effect keyed on the user id)
  // ───────────────────────────────────────────────────────────────────────────
  const [error, setError] = useState<string | null>(null);
  const processedImportNotificationIdsRef = useRef<Set<string>>(new Set());
  const initialLoadInitiatedRef = useRef<boolean>(false);

  useEffect(() => {
    if (userId) {
      return;
    }
    // Logged out (or never logged in): clear everything so no stale data or
    // leaked listener survives an account switch. The live collections clear
    // themselves via useLiveCollection; this resets the fetch-backed and
    // derived state.
    setAllUsers([]);
    setAllUsersLoaded(false);
    setSeerrMedia([]);
    setSeerrError(null);
    setSeerrLoaded(false);
    setMediaRefreshVersion(0);
    setSonarrSeasons({});
    setSonarrError(null);
    setSonarrLoaded(false);
    refreshRequestRef.current++;
    clearRecentlyAddedCache();
    setError(null);
    initialLoadInitiatedRef.current = false;
    processedImportNotificationIdsRef.current.clear();
    loadedMediaUserRef.current = undefined;
    mediaSessionRef.current = undefined;
    acceptedShareRequestsRef.current = [];
  }, [userId]);

  // ───────────────────────────────────────────────────────────────────────────
  // Initial load (users + Seerr) and the import-notification auto-refresh
  // ───────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (loadedMediaUserRef.current !== firebaseUser?.uid) {
      loadedMediaUserRef.current = firebaseUser?.uid;
      initialLoadInitiatedRef.current = false;
      clearRecentlyAddedCache();
    }
    if (!firebaseUser) {
      return;
    }
    if (initialLoadInitiatedRef.current) {
      return;
    }
    initialLoadInitiatedRef.current = true;

    const loadAllData = async () => {
      try {
        setError(null);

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

        // Note: Items, lists, rankings, friend requests, share requests,
        // notifications, and saved filters are loaded via snapshot listeners
        // owned by useLiveCollection. The loading gate keys on identity +
        // library only (see the `loading` memo below).
      } catch (err) {
        const errorMessage = ErrorHandler.handle(err, "Initial Data Loading");
        setError(errorMessage);
        // Mark as loaded even on error to prevent infinite loading
        setSeerrLoaded(true);
      }
    };

    loadAllData();
  }, [firebaseUser, allUsersLoaded, fetchAllUsers, fetchMedia]);

  /**
   * Automatically refreshes media data when a new import notification is received
   */
  useEffect(() => {
    if (!notificationsCollection.loaded || notificationsCollection.data.length === 0) {
      return;
    }

    // Find new import notifications that haven't been processed yet
    const newImportNotifications = notificationsCollection.data.filter(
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
  }, [notificationsCollection.data, notificationsCollection.loaded, refreshMedia]);

  // ───────────────────────────────────────────────────────────────────────────
  // Render gate (owner decision: identity + library only)
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Render-gate policy (decided with the owner): the app renders as soon as
   * the current user's identity and library are available. Seerr, share
   * requests, friend requests, notifications, and saved filters stream in
   * afterwards; every consumer already tolerates each source being empty or
   * errored, so gating the whole app on them only made first paint wait on the
   * slowest source. The all-or-nothing gate is gone by design.
   */
  const loading = useMemo(() => {
    if (!firebaseUser) {
      return false;
    }
    return !allUsersLoaded || !itemsCollection.loaded;
  }, [firebaseUser, allUsersLoaded, itemsCollection.loaded]);

  /**
   * Memoized context value so consumers don't re-render on every unrelated
   * state change.
   */
  const contextValue = useMemo(
    () => ({
      userData,
      allUsers,
      items: itemsCollection.data,
      itemsLoaded: itemsCollection.loaded,
      lists: listsCollection.data,
      listsLoaded: listsCollection.loaded,
      rankings: rankingsCollection.data,
      rankingsLoaded: rankingsCollection.loaded,
      seerrMedia,
      seerrError,
      seerrLoaded,
      mediaRefreshVersion,
      sonarrSeasons,
      sonarrError,
      sonarrLoaded,
      friendRequests: friendRequestsCollection.data,
      friendRequestsLoaded: friendRequestsCollection.loaded,
      shareRequests: shareRequestsCollection.data,
      shareRequestsLoaded: shareRequestsCollection.loaded,
      notifications: notificationsCollection.data,
      notificationsLoaded: notificationsCollection.loaded,
      savedFilters: savedFiltersCollection.data,
      savedFiltersLoaded: savedFiltersCollection.loaded,
      loading,
      error,
      refreshUserData,
      refreshItems,
      refreshLists,
      refreshRankings,
      refreshMedia,
      refreshAllUsers,
    }),
    [
      userData,
      allUsers,
      itemsCollection.data,
      itemsCollection.loaded,
      listsCollection.data,
      listsCollection.loaded,
      rankingsCollection.data,
      rankingsCollection.loaded,
      seerrMedia,
      seerrError,
      seerrLoaded,
      mediaRefreshVersion,
      sonarrSeasons,
      sonarrError,
      sonarrLoaded,
      friendRequestsCollection.data,
      friendRequestsCollection.loaded,
      shareRequestsCollection.data,
      shareRequestsCollection.loaded,
      notificationsCollection.data,
      notificationsCollection.loaded,
      savedFiltersCollection.data,
      savedFiltersCollection.loaded,
      loading,
      error,
      refreshUserData,
      refreshItems,
      refreshLists,
      refreshRankings,
      refreshMedia,
      refreshAllUsers,
    ]
  );

  return (
    <DataContext.Provider value={contextValue}>
      {children}
    </DataContext.Provider>
  );
}
