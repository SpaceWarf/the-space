// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, afterAll, expect, test, vi } from "vitest";
import { DataContext, type DataContextProps } from "../src/contexts/DataContext";
import { useEntityCrud } from "../src/hooks/useEntityCrud";
import { useItemMembership } from "../src/hooks/useItemMembership";
import { useSharedEntities } from "../src/hooks/useSharedEntities";
import type { Item } from "../src/state/item";
import {
  filterOutListItemMetadata,
  findListItemMetadata,
  itemIdentityKey,
  listItemMatchesItem,
  rankingItemId,
  type ItemIdentity,
  type ListItemMetadata,
} from "../src/state/list";
import type { ShareRequest } from "../src/state/share-request";
import type { User } from "../src/state/user";

// Mutable mock implementations the hooks call into. vi.hoisted keeps them
// available to the hoisted vi.mock factories.
const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  enrichItemFromId: vi.fn(),
  updateList: vi.fn(),
  createList: vi.fn(),
  createRanking: vi.fn(),
  deleteList: vi.fn(),
  deleteRanking: vi.fn(),
  updateRanking: vi.fn(),
  getList: vi.fn(),
  unshareCollection: vi.fn(),
  removeItemFromRanking: vi.fn(),
  addUnrankedItemToRanking: vi.fn(),
  syncCollectionToRankings: vi.fn(),
  createItem: vi.fn(),
  updateItem: vi.fn(),
  getShareRequestsByListId: vi.fn(),
  getShareRequestsByRankingId: vi.fn(),
}));

vi.mock("../src/components/toast", (): object => ({
  showToast: mocks.showToast,
}));

vi.mock("../src/services/tmdb", (): object => ({
  TmdbService: { enrichItemFromId: mocks.enrichItemFromId },
}));

vi.mock("../src/services/firestore", (): object => ({
  FirestoreService: {
    updateList: mocks.updateList,
    createList: mocks.createList,
    createRanking: mocks.createRanking,
    deleteList: mocks.deleteList,
    deleteRanking: mocks.deleteRanking,
    updateRanking: mocks.updateRanking,
    getList: mocks.getList,
    unshareCollection: mocks.unshareCollection,
    removeItemFromRanking: mocks.removeItemFromRanking,
    addUnrankedItemToRanking: mocks.addUnrankedItemToRanking,
    syncCollectionToRankings: mocks.syncCollectionToRankings,
    createItem: mocks.createItem,
    updateItem: mocks.updateItem,
    getShareRequestsByListId: mocks.getShareRequestsByListId,
    getShareRequestsByRankingId: mocks.getShareRequestsByRankingId,
  },
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// ErrorHandler.handle console.errors on every handled failure; the tests
// trigger handled failures on purpose, so silence it for the file.
const originalConsoleError = console.error;
beforeAll((): void => {
  console.error = (): void => {};
});
afterAll((): void => {
  console.error = originalConsoleError;
});

let root: Root;

afterEach(async (): Promise<void> => {
  if (root) {
    await act(async (): Promise<void> => root.unmount());
    root = undefined as unknown as Root;
  }
  vi.clearAllMocks();
});

/**
 * Builds a collection-entry metadata fixture.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture metadata
 */
function makeEntry(
  overrides: Partial<ListItemMetadata> &
    Pick<ListItemMetadata, "tmdbId" | "mediaType">
): ListItemMetadata {
  return {
    posterPath: null,
    title: "Entry",
    releaseDate: null,
    genres: [],
    ...overrides,
  };
}

/**
 * Builds a User fixture.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture user
 */
function makeUser(overrides: Partial<User> & Pick<User, "id">): User {
  return {
    name: "User",
    code: "CODE",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

/**
 * Builds a DataContext value for the hooks under test.
 * @param overrides - Context fields to override
 * @returns The context value
 */
function makeContext(
  overrides: Partial<DataContextProps> = {}
): DataContextProps {
  return {
    userData: null,
    allUsers: [],
    items: [],
    itemsLoaded: true,
    lists: [],
    listsLoaded: true,
    rankings: [],
    rankingsLoaded: true,
    seerrMedia: [],
    seerrError: null,
    seerrLoaded: true,
    mediaRefreshVersion: 0,
    sonarrSeasons: {},
    sonarrError: null,
    sonarrLoaded: false,
    friendRequests: [],
    friendRequestsLoaded: true,
    shareRequests: [],
    shareRequestsLoaded: true,
    notifications: [],
    notificationsLoaded: true,
    savedFilters: [],
    savedFiltersLoaded: true,
    loading: false,
    error: null,
    refreshUserData: async (): Promise<void> => {},
    refreshItems: async (): Promise<void> => {},
    refreshLists: async (): Promise<void> => {},
    refreshRankings: async (): Promise<void> => {},
    refreshMedia: async (): Promise<null> => null,
    refreshAllUsers: async (): Promise<void> => {},
    refreshShareRequests: async (): Promise<void> => {},
    ...overrides,
  };
}

/**
 * Renders a hook inside an optional DataContext provider and returns its value.
 * @param useHook - The hook to exercise
 * @param contextValue - Optional context value to provide
 * @returns The hook's return value (latest render)
 */
function renderHook<T>(useHook: () => T, contextValue?: DataContextProps): T {
  const captured: { value: T } = { value: undefined as unknown as T };
  function Probe(): null {
    captured.value = useHook();
    return null;
  }
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act((): void => {
    root.render(
      contextValue ? (
        <DataContext.Provider value={contextValue}>
          <Probe />
        </DataContext.Provider>
      ) : (
        <Probe />
      )
    );
  });
  return captured.value;
}

// ─────────────────────────────────────────────────────────────────────────────
// Identity helpers (src/state/list.ts)
// ─────────────────────────────────────────────────────────────────────────────

test("listItemMatchesItem matches movies on tmdbId alone and TV shows on season", (): void => {
  const movie: ItemIdentity = { tmdbId: 100, mediaType: "movie" };
  const tvS1: ItemIdentity = { tmdbId: 100, mediaType: "tv", seasonNumber: 1 };
  const tvWhole: ItemIdentity = { tmdbId: 100, mediaType: "tv" };

  // Movies match on tmdbId alone, regardless of the entry's seasonNumber
  expect(listItemMatchesItem(makeEntry({ tmdbId: 100, mediaType: "movie" }), movie)).toBe(true);
  expect(listItemMatchesItem(makeEntry({ tmdbId: 101, mediaType: "movie" }), movie)).toBe(false);

  // TV entries must match the seasonNumber exactly
  expect(listItemMatchesItem(makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 1 }), tvS1)).toBe(true);
  expect(listItemMatchesItem(makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 2 }), tvS1)).toBe(false);

  // An undefined season (whole show) only matches another whole-show entry
  expect(listItemMatchesItem(makeEntry({ tmdbId: 100, mediaType: "tv" }), tvWhole)).toBe(true);
  expect(listItemMatchesItem(makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 1 }), tvWhole)).toBe(false);
  expect(listItemMatchesItem(makeEntry({ tmdbId: 100, mediaType: "tv" }), tvS1)).toBe(false);
});

test("find and filter helpers route through the shared identity match", (): void => {
  const entries: ListItemMetadata[] = [
    makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 1 }),
    makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 2 }),
    makeEntry({ tmdbId: 101, mediaType: "movie" }),
  ];
  const identity: ItemIdentity = { tmdbId: 100, mediaType: "tv", seasonNumber: 2 };

  expect(findListItemMetadata(entries, identity)?.seasonNumber).toBe(2);
  expect(findListItemMetadata(entries, { tmdbId: 999, mediaType: "movie" })).toBeUndefined();

  const remaining = filterOutListItemMetadata(entries, identity);
  expect(remaining).toHaveLength(2);
  expect(remaining.some((entry) => entry.seasonNumber === 2)).toBe(false);
});

test("rankingItemId and itemIdentityKey produce the shared key formats", (): void => {
  expect(rankingItemId({ tmdbId: 100 })).toBe("ranking-item-100");
  expect(rankingItemId({ tmdbId: 100, seasonNumber: 2 })).toBe("ranking-item-100-s2");
  expect(itemIdentityKey({ tmdbId: 100, mediaType: "movie" })).toBe("100");
  expect(itemIdentityKey({ tmdbId: 100, mediaType: "tv", seasonNumber: 2 })).toBe("100-2");
});

// ─────────────────────────────────────────────────────────────────────────────
// useItemMembership
// ─────────────────────────────────────────────────────────────────────────────

test("membership handlers enforce authentication with the configured messages", async (): Promise<void> => {
  const handlers = renderHook(() =>
    useItemMembership({ items: [], userData: null })
  );

  // The library-item handlers enforce authentication via the shared guard
  await expect(
    handlers.addLibraryItemToList("list-1", "item-1")
  ).rejects.toThrow("User not authenticated");
  await expect(
    handlers.addIdentityToLibrary(
      { tmdbId: 1, mediaType: "movie" },
      makeEntry({ tmdbId: 1, mediaType: "movie" })
    )
  ).rejects.toThrow("User not authenticated");

  // Message overrides change the user-visible wording
  const overridden = renderHook(() =>
    useItemMembership({
      items: [],
      userData: null,
      messages: { notAuthenticated: "Sign in first" },
    })
  );
  await expect(
    overridden.addLibraryItemToList("list-1", "item-1")
  ).rejects.toThrow("Sign in first");
});

test("addIdentityToList guards duplicates and syncs linked rankings", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  const refreshLists = vi.fn(async (): Promise<void> => {});
  mocks.getList.mockResolvedValue({
    id: "list-2",
    items: [makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 1 })],
  });

  const handlers = renderHook(
    () => useItemMembership({ items: [], userData, refreshLists }),
    makeContext({ userData })
  );

  // Duplicate season 1 is rejected with the default message
  await expect(
    handlers.addIdentityToList("list-2", makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 1 }))
  ).rejects.toThrow("This item is already in the collection");
  expect(mocks.updateList).not.toHaveBeenCalled();

  // A new season is appended, synced to rankings, and refreshes the cache
  await handlers.addIdentityToList("list-2", makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 2 }));
  expect(mocks.updateList).toHaveBeenCalledTimes(1);
  const updatedItems = mocks.updateList.mock.calls[0]?.[1]?.items as ListItemMetadata[];
  expect(updatedItems).toHaveLength(2);
  expect(mocks.syncCollectionToRankings).toHaveBeenCalledWith("list-2", updatedItems[1]);
  expect(refreshLists).toHaveBeenCalledTimes(1);
});

test("message overrides propagate to thrown errors", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  mocks.getList.mockResolvedValue(null);

  const handlers = renderHook(
    () =>
      useItemMembership({
        items: [],
        userData,
        messages: {
          listNotFound: "Collection not found",
          itemNotFound: "Item not found in collection",
        },
      }),
    makeContext({ userData })
  );

  await expect(
    handlers.addIdentityToList("list-2", makeEntry({ tmdbId: 1, mediaType: "movie" }))
  ).rejects.toThrow("Collection not found");
  await expect(
    handlers.addIdentityToLibrary({ tmdbId: 1, mediaType: "movie" }, undefined)
  ).rejects.toThrow("Item not found in collection");
});

test("addIdentityToLibrary enriches from TMDB and creates the library item", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  const refreshItems = vi.fn(async (): Promise<void> => {});
  mocks.enrichItemFromId.mockResolvedValue({
    tmdbId: 100,
    title: " enriched ",
    mediaType: "movie",
    posterPath: null,
    releaseDate: null,
    genres: [],
  });

  const handlers = renderHook(
    () => useItemMembership({ items: [], userData, refreshItems }),
    makeContext({ userData })
  );

  await handlers.addIdentityToLibrary(
    { tmdbId: 100, mediaType: "movie" },
    makeEntry({ tmdbId: 100, mediaType: "movie" })
  );
  expect(mocks.enrichItemFromId).toHaveBeenCalledWith(100, "movie");
  expect(mocks.createItem).toHaveBeenCalledTimes(1);
  const createdItem = mocks.createItem.mock.calls[0]?.[1] as Partial<Item>;
  expect(createdItem.status).toBe("to_watch");
  expect(refreshItems).toHaveBeenCalledTimes(1);
});

test("handleStatusChange toasts on failure instead of throwing", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  mocks.updateItem.mockRejectedValue(new Error("write failed"));

  const handlers = renderHook(
    () => useItemMembership({ items: [], userData }),
    makeContext({ userData })
  );

  await handlers.handleStatusChange("item-1", "watched");
  expect(mocks.showToast).toHaveBeenCalledWith("write failed", "error", 5000);
});

test("identity-based ranking handlers write and refresh", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  const refreshRankings = vi.fn(async (): Promise<void> => {});
  mocks.removeItemFromRanking.mockResolvedValue(undefined);
  mocks.addUnrankedItemToRanking.mockResolvedValue(undefined);

  const handlers = renderHook(
    () => useItemMembership({ items: [], userData, refreshRankings }),
    makeContext({ userData })
  );

  const identity: ItemIdentity = { tmdbId: 100, mediaType: "tv", seasonNumber: 1 };
  await handlers.removeIdentityFromRanking("ranking-1", identity);
  expect(mocks.removeItemFromRanking).toHaveBeenCalledWith("ranking-1", identity);

  const metadata = makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 1 });
  await handlers.addIdentityToRanking("ranking-1", metadata);
  expect(mocks.addUnrankedItemToRanking).toHaveBeenCalledWith("ranking-1", metadata);
  expect(refreshRankings).toHaveBeenCalledTimes(2);
});

// ─────────────────────────────────────────────────────────────────────────────
// useEntityCrud
// ─────────────────────────────────────────────────────────────────────────────

test("crud create requires authentication and writes through to Firestore", async (): Promise<void> => {
  const unauthenticated = renderHook(() =>
    useEntityCrud({ kind: "list", userData: null, allUsers: [], refreshEntities: async (): Promise<void> => {} })
  );
  await expect(unauthenticated.create("Name")).rejects.toThrow("User not logged in");

  const userData = makeUser({ id: "user-1" });
  const refreshEntities = vi.fn(async (): Promise<void> => {});
  mocks.createList.mockResolvedValue(undefined);
  mocks.createRanking.mockResolvedValue(undefined);

  const crud = renderHook(
    () => useEntityCrud({ kind: "list", userData, allUsers: [], refreshEntities }),
    makeContext({ userData })
  );
  await crud.create("My Collection");
  expect(mocks.createList).toHaveBeenCalledWith("user-1", { name: "My Collection", items: [] });
  expect(refreshEntities).toHaveBeenCalledTimes(1);

  const rankingCrud = renderHook(
    () => useEntityCrud({ kind: "ranking", userData, allUsers: [], refreshEntities }),
    makeContext({ userData })
  );
  await rankingCrud.create("My Ranking", { listId: "list-1", unrankedItems: [] });
  expect(mocks.createRanking).toHaveBeenCalledWith("user-1", {
    name: "My Ranking",
    items: [],
    unrankedItems: [],
    listId: "list-1",
  });
});

test("crud rename rethrows after toasting so modals stay open", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  mocks.updateList.mockRejectedValue(new Error("rename failed"));

  const crud = renderHook(
    () => useEntityCrud({ kind: "list", userData, allUsers: [], refreshEntities: async (): Promise<void> => {} }),
    makeContext({ userData })
  );

  await expect(crud.rename("list-1", "New Name")).rejects.toThrow("rename failed");
  expect(mocks.showToast).toHaveBeenCalledWith("rename failed", "error", 5000);
});

test("crud togglePin toasts on failure without rethrowing", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  mocks.updateList.mockRejectedValue(new Error("pin failed"));

  const crud = renderHook(
    () => useEntityCrud({ kind: "list", userData, allUsers: [], refreshEntities: async (): Promise<void> => {} }),
    makeContext({ userData })
  );

  await crud.togglePin("list-1", true);
  expect(mocks.showToast).toHaveBeenCalledWith("pin failed", "error", 5000);
});

test("crud removeShared reports success only when a matching accepted request exists", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  const otherUser = makeUser({ id: "user-2", name: "Other" });
  const shareRequest: ShareRequest = {
    id: "req-1",
    fromUserId: "user-2",
    toUserId: "user-1",
    status: "accepted",
    listId: "list-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
  };
  mocks.unshareCollection.mockResolvedValue(undefined);

  const crud = renderHook(
    () => useEntityCrud({ kind: "list", userData, allUsers: [otherUser], refreshEntities: async (): Promise<void> => {} }),
    makeContext({ userData, shareRequests: [shareRequest] })
  );

  // A matching accepted request is removed and reported as success
  const removed = await crud.removeShared("list-1");
  expect(removed).toBe(true);
  expect(mocks.unshareCollection).toHaveBeenCalledWith("list-1", undefined, "user-2", "user-1");
  expect(mocks.showToast).toHaveBeenCalledWith(
    "Collection removed from your collections",
    "success",
    5000
  );

  // A different entity is a no-op
  vi.clearAllMocks();
  const removedOther = await crud.removeShared("list-999");
  expect(removedOther).toBe(false);
  expect(mocks.unshareCollection).not.toHaveBeenCalled();
});

test("crud getSharedWith resolves recipients and falls back to [] on failure", async (): Promise<void> => {
  const userData = makeUser({ id: "user-1" });
  const recipientA = makeUser({ id: "user-2", name: "A" });
  const recipientB = makeUser({ id: "user-3", name: "B" });
  const stranger = makeUser({ id: "user-4", name: "Stranger" });

  const accepted: ShareRequest = {
    id: "req-1",
    fromUserId: "user-1",
    toUserId: "user-2",
    status: "accepted",
    listId: "list-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
  };
  const pending: ShareRequest = {
    ...accepted,
    id: "req-2",
    toUserId: "user-3",
    status: "pending",
  };
  const denied: ShareRequest = {
    ...accepted,
    id: "req-3",
    toUserId: "user-4",
    status: "denied",
  };

  mocks.getShareRequestsByListId.mockResolvedValue([accepted, pending, denied]);

  const crud = renderHook(
    () => useEntityCrud({ kind: "list", userData, allUsers: [recipientA, recipientB, stranger], refreshEntities: async (): Promise<void> => {} }),
    makeContext({ userData })
  );

  const sharedWith = await crud.getSharedWith("list-1");
  expect(sharedWith.map((user) => user.id)).toEqual(["user-2", "user-3"]);

  // Failure falls back to an empty list so the delete modal can still open
  mocks.getShareRequestsByListId.mockRejectedValue(new Error("fetch failed"));
  const fallback = await crud.getSharedWith("list-1");
  expect(fallback).toEqual([]);
});

// ─────────────────────────────────────────────────────────────────────────────
// useSharedEntities
// ─────────────────────────────────────────────────────────────────────────────

test("useSharedEntities derives incoming shares and outgoing share counts", (): void => {
  const userData = makeUser({ id: "user-1" });
  const incoming: ShareRequest = {
    id: "req-1",
    fromUserId: "user-2",
    toUserId: "user-1",
    status: "accepted",
    listId: "list-1",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
  };
  const outgoingAccepted: ShareRequest = {
    ...incoming,
    id: "req-2",
    fromUserId: "user-1",
    toUserId: "user-3",
    status: "accepted",
  };
  const outgoingPending: ShareRequest = {
    ...incoming,
    id: "req-3",
    fromUserId: "user-1",
    toUserId: "user-4",
    status: "pending",
  };
  const denied: ShareRequest = {
    ...incoming,
    id: "req-4",
    fromUserId: "user-1",
    toUserId: "user-5",
    status: "denied",
  };

  const result = renderHook(
    () => useSharedEntities("list"),
    makeContext({ userData, shareRequests: [incoming, outgoingAccepted, outgoingPending, denied] })
  );

  expect(result.acceptedShareRequests).toHaveLength(1);
  expect(result.sharedMap.get("list-1")?.sharedBy).toBe("user-2");
  expect(result.shareCountMap.get("list-1")).toBe(2);
});
