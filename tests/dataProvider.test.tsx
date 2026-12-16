// @vitest-environment jsdom
import { act, useContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { User as FirebaseUser } from "firebase/auth";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { DataProvider } from "../src/contexts/DataProvider";
import { DataContext, type DataContextProps } from "../src/contexts/DataContext";
import type { Item } from "../src/state/item";
import type { ShareRequest } from "../src/state/share-request";

// Mutable mock implementations the provider calls into. vi.hoisted keeps them
// available to the hoisted vi.mock factories.
const mocks = vi.hoisted(() => ({
  subscribeToItems: vi.fn(),
  subscribeToLists: vi.fn(),
  subscribeToRankings: vi.fn(),
  subscribeToFriendRequests: vi.fn(),
  subscribeToShareRequests: vi.fn(),
  subscribeToNotifications: vi.fn(),
  subscribeToSavedFilters: vi.fn(),
  getUsers: vi.fn(),
  backfillWatchedAt: vi.fn(),
  getMediaData: vi.fn(),
}));

vi.mock("../src/services/firestore", (): object => ({
  FirestoreService: {
    subscribeToItems: mocks.subscribeToItems,
    subscribeToLists: mocks.subscribeToLists,
    subscribeToRankings: mocks.subscribeToRankings,
    subscribeToFriendRequests: mocks.subscribeToFriendRequests,
    subscribeToShareRequests: mocks.subscribeToShareRequests,
    subscribeToNotifications: mocks.subscribeToNotifications,
    subscribeToSavedFilters: mocks.subscribeToSavedFilters,
    getUsers: mocks.getUsers,
    backfillWatchedAt: mocks.backfillWatchedAt,
  },
}));

vi.mock("../src/services/functions", (): object => ({
  getMediaData: mocks.getMediaData,
  getSonarrAvailability: vi.fn(async (): Promise<{ items: unknown[]; error: string | null }> => ({ items: [], error: null })),
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root | null = null;

afterEach(async (): Promise<void> => {
  if (root) {
    await act(async (): Promise<void> => root?.unmount());
    root = null;
  }
  vi.clearAllMocks();
});

/**
 * Builds a firebase auth user stand-in (the provider only reads `uid`).
 * @param uid - The user id
 * @returns The firebase user
 */
function makeFirebaseUser(uid: string): FirebaseUser {
  return { uid } as FirebaseUser;
}

/**
 * Builds a share request fixture.
 * @param overrides - Fields to override
 * @returns The share request
 */
function makeShareRequest(
  overrides: Partial<ShareRequest> & Pick<ShareRequest, "id" | "status">
): ShareRequest {
  return {
    fromUserId: "other-user",
    toUserId: "user-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

/**
 * Tracks the snapshot callbacks delivered by a mocked subscribe function.
 */
class ListenerTracker<T> {
  readonly callbacks: Array<(data: T[]) => void> = [];
  readonly unsubscribes: Array<() => void> = [];
  readonly userIds: Array<string> = [];

  /**
   * Wires the tracker into a vi.fn mock.
   * @param mock - The subscribe mock to instrument
   */
  track(mock: ReturnType<typeof vi.fn>): void {
    mock.mockImplementation(
      (userId: string, callback: (data: T[]) => void): (() => void) => {
        this.userIds.push(userId);
        this.callbacks.push(callback);
        const unsubscribe = vi.fn((): void => {
          this.unsubscribes.push(unsubscribe);
        });
        return unsubscribe;
      }
    );
  }

  /** Number of times the subscribe mock has been called. */
  get callCount(): number {
    return this.callbacks.length;
  }

  /** Delivers a snapshot to the most recently established listener. */
  deliver(data: T[]): void {
    const callback = this.callbacks[this.callbacks.length - 1];
    act((): void => callback(data));
  }
}

const items = new ListenerTracker<Item>();
const lists = new ListenerTracker<{ id: string }>();
const rankings = new ListenerTracker<{ id: string }>();
const friendRequests = new ListenerTracker<{ id: string }>();
const shareRequests = new ListenerTracker<ShareRequest>();
const notifications = new ListenerTracker<{ id: string }>();
const savedFilters = new ListenerTracker<{ id: string }>();

/**
 * Mounts the provider with a probe that captures the latest context value.
 * @param firebaseUser - The authenticated firebase user (null when logged out)
 * @returns A function returning the latest context value
 */
async function mountProvider(
  firebaseUser: FirebaseUser | null
): Promise<() => DataContextProps> {
  const captured: { value: DataContextProps } = {
    value: undefined as unknown as DataContextProps,
  };
  function Probe(): null {
    captured.value = useContext(DataContext);
    return null;
  }
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async (): Promise<void> => {
    root?.render(
      <DataProvider firebaseUser={firebaseUser}>
        <Probe />
      </DataProvider>
    );
  });
  return (): DataContextProps => captured.value;
}

beforeAll((): void => {
  items.track(mocks.subscribeToItems);
  lists.track(mocks.subscribeToLists);
  rankings.track(mocks.subscribeToRankings);
  friendRequests.track(mocks.subscribeToFriendRequests);
  shareRequests.track(mocks.subscribeToShareRequests);
  notifications.track(mocks.subscribeToNotifications);
  savedFilters.track(mocks.subscribeToSavedFilters);
  mocks.getUsers.mockResolvedValue([]);
  mocks.backfillWatchedAt.mockResolvedValue(undefined);
  mocks.getMediaData.mockResolvedValue({
    data: { seerr: { items: [], error: null } },
  });
});

test("the render gate opens on identity + library while Seerr is still pending", async (): Promise<void> => {
  // getUsers resolves immediately; the Seerr fetch never settles.
  mocks.getUsers.mockResolvedValue([
    {
      id: "user-1",
      name: "User",
      code: "CODE",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      deleted: false,
    },
  ]);
  mocks.getMediaData.mockReturnValue(new Promise<never>(() => {}));

  const getContext = await mountProvider(makeFirebaseUser("user-1"));
  expect(getContext().loading).toBe(true);

  // The items snapshot arrives: identity + library are now available, so the
  // app renders even though Seerr has not settled.
  items.deliver([{ id: "item-1" } as Item]);
  await act(async (): Promise<void> => {});

  const context = getContext();
  expect(context.itemsLoaded).toBe(true);
  expect(context.items).toHaveLength(1);
  expect(context.loading).toBe(false);
  expect(context.seerrLoaded).toBe(false);
});

test("share-request changes only re-subscribe lists and rankings when the accepted set changes", async (): Promise<void> => {
  const getContext = await mountProvider(makeFirebaseUser("user-1"));

  // Before the share-request snapshot arrives, the merged listeners wait.
  expect(lists.callCount).toBe(0);
  expect(rankings.callCount).toBe(0);

  // First share-request snapshot (empty): the merged listeners subscribe once.
  shareRequests.deliver([]);
  expect(getContext().shareRequestsLoaded).toBe(true);
  expect(lists.callCount).toBe(1);
  expect(rankings.callCount).toBe(1);

  // An unrelated pending request from another user: no re-subscribe.
  shareRequests.deliver([
    makeShareRequest({ id: "req-1", status: "pending", toUserId: "user-2" }),
  ]);
  expect(lists.callCount).toBe(1);
  expect(rankings.callCount).toBe(1);

  // A second snapshot carrying the same accepted set: no re-subscribe.
  shareRequests.deliver([
    makeShareRequest({ id: "req-1", status: "pending", toUserId: "user-2" }),
  ]);
  expect(lists.callCount).toBe(1);
  expect(rankings.callCount).toBe(1);

  // An accepted request for the current user: the accepted set changed, so the
  // merged listeners re-subscribe exactly once each.
  shareRequests.deliver([
    makeShareRequest({ id: "req-1", status: "pending", toUserId: "user-2" }),
    makeShareRequest({ id: "req-2", status: "accepted", toUserId: "user-1" }),
  ]);
  expect(lists.callCount).toBe(2);
  expect(rankings.callCount).toBe(2);
});

test("logout clears every source and unsubscribes every listener", async (): Promise<void> => {
  const getContext = await mountProvider(makeFirebaseUser("user-1"));

  items.deliver([{ id: "item-1" } as Item]);
  friendRequests.deliver([{ id: "fr-1" }]);
  // The share-requests snapshot must arrive first: the lists/rankings merged
  // listeners only subscribe once their share-gate opens.
  shareRequests.deliver([]);
  lists.deliver([{ id: "list-1" }]);
  rankings.deliver([{ id: "ranking-1" }]);
  notifications.deliver([{ id: "n-1" }]);
  savedFilters.deliver([{ id: "sf-1" }]);
  await act(async (): Promise<void> => {});

  expect(getContext().items).toHaveLength(1);
  expect(getContext().lists).toHaveLength(1);
  expect(getContext().rankings).toHaveLength(1);
  expect(getContext().friendRequests).toHaveLength(1);
  expect(getContext().notifications).toHaveLength(1);
  expect(getContext().savedFilters).toHaveLength(1);

  // Every source has exactly one live listener at this point.
  const trackers = [
    items,
    lists,
    rankings,
    friendRequests,
    shareRequests,
    notifications,
    savedFilters,
  ];
  const unsubscribesBefore = trackers.map((tracker) => tracker.unsubscribes.length);

  // Log out: every live listener is torn down exactly once...
  await act(async (): Promise<void> => {
    root?.unmount();
  });
  root = null;
  const unsubscribesAfterUnmount = trackers.map((tracker) => tracker.unsubscribes.length);
  expect(unsubscribesAfterUnmount.map((count, index) => count - unsubscribesBefore[index])).toEqual(
    trackers.map(() => 1)
  );

  // ...and a logged-out mount subscribes nothing and renders empty state.
  const callsBeforeLoggedOutMount = trackers.map((tracker) => tracker.callCount);
  const getContextLoggedOut = await mountProvider(null);
  const loggedOut = getContextLoggedOut();

  expect(loggedOut.items).toEqual([]);
  expect(loggedOut.itemsLoaded).toBe(false);
  expect(loggedOut.lists).toEqual([]);
  expect(loggedOut.listsLoaded).toBe(false);
  expect(loggedOut.rankings).toEqual([]);
  expect(loggedOut.rankingsLoaded).toBe(false);
  expect(loggedOut.friendRequests).toEqual([]);
  expect(loggedOut.friendRequestsLoaded).toBe(false);
  expect(loggedOut.notifications).toEqual([]);
  expect(loggedOut.notificationsLoaded).toBe(false);
  expect(loggedOut.savedFilters).toEqual([]);
  expect(loggedOut.savedFiltersLoaded).toBe(false);
  expect(loggedOut.shareRequests).toEqual([]);
  expect(loggedOut.shareRequestsLoaded).toBe(false);
  expect(loggedOut.loading).toBe(false);

  expect(trackers.map((tracker) => tracker.callCount)).toEqual(callsBeforeLoggedOutMount);
});

test("account switching re-subscribes every collection for the new user", async (): Promise<void> => {
  mocks.getUsers.mockResolvedValue([]);
  const getContext = await mountProvider(makeFirebaseUser("user-1"));

  items.deliver([{ id: "item-1" } as Item]);
  shareRequests.deliver([]);
  await act(async (): Promise<void> => {});

  const before = getContext();
  expect(before.items).toHaveLength(1);

  // Switch accounts: the old listeners are torn down and fresh ones subscribe
  // with the new user id; the new user's data starts empty.
  await act(async (): Promise<void> => {
    root?.unmount();
  });
  root = null;
  const getContextSwitched = await mountProvider(makeFirebaseUser("user-2"));
  const switched = getContextSwitched();

  expect(items.userIds).toContain("user-1");
  expect(items.userIds).toContain("user-2");
  expect(switched.items).toEqual([]);
  expect(switched.itemsLoaded).toBe(false);
});