// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import type { User as FirebaseUser } from "firebase/auth";
import { afterEach, beforeAll, afterAll, expect, test, vi } from "vitest";
import { DataProvider } from "../src/contexts/DataProvider";
import { printAction } from "../src/components/export-csv/print";
import { Library } from "../src/pages/library/library";
import { ListDetail } from "../src/pages/list-detail/list-detail";
import { RankingDetail } from "../src/pages/ranking-detail/ranking-detail";
import type { Item } from "../src/state/item";
import type { List } from "../src/state/list";
import type { Ranking } from "../src/state/ranking";
import type { User } from "../src/state/user";

// The three print surfaces read through DataProvider's snapshot listeners;
// the mocked Firestore service delivers the mutable fixtures below (same
// pattern as libraryBrowseUx / hubBrowseUx).
const mocks = vi.hoisted(() => ({
  items: [] as Item[],
  lists: [] as List[],
  rankings: [] as Ranking[],
  users: [] as User[],
}));

vi.mock("../src/services/functions", (): object => ({
  getMediaData: vi.fn(
    async (): Promise<{
      data: { seerr: { items: unknown[]; error: string | null } };
    }> => ({
      data: { seerr: { items: [], error: null } },
    })
  ),
  getSonarrAvailability: vi.fn(async (): Promise<{ items: unknown[]; error: string | null }> => ({ items: [], error: null })),
}));

vi.mock("../src/services/firestore", (): object => ({
  FirestoreService: {
    getUsers: vi.fn(async (): Promise<User[]> => mocks.users),
    backfillWatchedAt: vi.fn(async (): Promise<number> => 0),
    subscribeToItems: (
      _id: string,
      callback: (items: Item[]) => void
    ): (() => void) => {
      callback(mocks.items);
      return (): void => {};
    },
    ...Object.fromEntries(
      [
        "Lists",
        "Rankings",
        "FriendRequests",
        "ShareRequests",
        "Notifications",
        "SavedFilters",
      ].map(
        (
          name: string
        ): [string, (_id: string, callback: (items: unknown[]) => void) => () => void] => [
          `subscribeTo${name}`,
          (_id: string, callback: (items: unknown[]) => void): (() => void) => {
            callback(name === "Lists" ? mocks.lists : name === "Rankings" ? mocks.rankings : []);
            return (): void => {};
          },
        ]
      )
    ),
    // AnnouncementBanner subscribes once userData resolves (PageWrapper
    // renders it); deliver nothing so the banner stays hidden.
    subscribeToAnnouncement: (
      callback: (announcement: unknown) => void
    ): (() => void) => {
      callback(null);
      return (): void => {};
    },
    // RankingDetail's owner view subscribes to recipient rankings on mount;
    // deliver nothing so the side-by-side view stays closed.
    subscribeToRecipientRankings: (
      _id: string,
      callback: (rankings: unknown[]) => void
    ): (() => void) => {
      callback([]);
      return (): void => {};
    },
    subscribeToRanking: (
      _id: string,
      callback: (ranking: unknown) => void
    ): (() => void) => {
      callback(null);
      return (): void => {};
    },
    getShareRequestsByListId: vi.fn(async (): Promise<unknown[]> => []),
    getShareRequestsByRankingId: vi.fn(async (): Promise<unknown[]> => []),
    updateRanking: vi.fn(async (): Promise<void> => {}),
    createList: vi.fn(
      async (
        _userId: string,
        listData: Record<string, unknown>
      ): Promise<unknown> => ({ id: "l-new", ...listData })
    ),
    updateList: vi.fn(
      async (
        listId: string,
        data: Record<string, unknown>
      ): Promise<void> => {
        mocks.lists = mocks.lists.map((list) =>
          list.id === listId ? { ...list, ...data } : list
        );
      }
    ),
  },
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
vi.stubGlobal("scrollTo", vi.fn());

// DataProvider's async initial fetches dispatch state updates from scheduler
// tasks that can run after a test's act scope closes; the updates are no-ops.
const originalConsoleError = console.error;
beforeAll((): void => {
  console.error = (...args: unknown[]): void => {
    if (typeof args[0] === "string" && args[0].includes("not wrapped in act")) {
      return;
    }
    originalConsoleError(...args);
  };
});
afterAll((): void => {
  console.error = originalConsoleError;
});

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const firebaseUser: FirebaseUser = { uid: "user-1" } as FirebaseUser;
const appUser: User = { id: "user-1", name: "Me", code: "me" } as User;

/**
 * Builds a library Item fixture with sensible defaults.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture item
 */
function makeItem(overrides: Partial<Item> & Pick<Item, "id">): Item {
  return {
    userId: "user-1",
    title: "Item",
    status: "to_watch",
    mediaType: "movie",
    tmdbId: 1,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    posterPath: null,
    backdropPath: null,
    overview: "",
    releaseDate: null,
    voteAverage: null,
    voteCount: 0,
    popularity: 0,
    genres: [],
    originalLanguage: "en",
    originalTitle: "Item",
    tagline: "",
    homepage: "",
    ...overrides,
  };
}

/**
 * Builds a List fixture with sensible defaults.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture collection
 */
function makeList(overrides: Partial<List> & Pick<List, "id">): List {
  return {
    userId: "user-1",
    name: "Collection",
    items: [],
    pinned: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

/**
 * Builds a Ranking fixture with sensible defaults.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture ranking
 */
function makeRanking(
  overrides: Partial<Ranking> & Pick<Ranking, "id">
): Ranking {
  return {
    userId: "user-1",
    name: "Ranking",
    items: [],
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

afterEach(async (): Promise<void> => {
  if (root) {
    await act(async (): Promise<void> => {
      root?.unmount();
    });
    root = null;
  }
  host?.remove();
  host = null;
  mocks.items = [];
  mocks.lists = [];
  mocks.rankings = [];
  mocks.users = [];
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

/**
 * Mounts one of the three print surfaces inside DataProvider + MemoryRouter.
 * @param entry - The initial router location (path + search)
 * @returns The mounted render host
 */
async function mountSurface(entry: string): Promise<HTMLDivElement> {
  const element: HTMLDivElement = document.createElement("div");
  document.body.append(element);
  host = element;
  root = createRoot(element);
  await act(async (): Promise<void> => {
    root?.render(
      <MemoryRouter initialEntries={[entry]}>
        <DataProvider firebaseUser={firebaseUser}>
          <Routes>
            <Route path="/library" element={<Library />} />
            <Route path="/collections/:listId" element={<ListDetail />} />
            <Route path="/rankings/:rankingId" element={<RankingDetail />} />
          </Routes>
        </DataProvider>
      </MemoryRouter>
    );
  });
  return element;
}

/**
 * Opens the surface's Export dropdown and clicks the Print item.
 * @param surfaceHost - The mounted render host
 * @returns The window.print spy installed for the interaction
 */
async function openMenuAndPrint(
  surfaceHost: HTMLDivElement
): ReturnType<typeof vi.fn> {
  const printSpy = vi.fn();
  vi.stubGlobal("print", printSpy);

  const trigger = surfaceHost.querySelector<HTMLButtonElement>(
    ".export-menu__trigger"
  );
  expect(trigger).not.toBeNull();
  await act(async (): Promise<void> => {
    trigger?.click();
  });

  // The dropdown offers the CSV action ahead of the new Print action.
  const items = [
    ...surfaceHost.querySelectorAll<HTMLButtonElement>(".export-menu__item"),
  ];
  expect(items.map((item) => item.textContent)).toEqual([
    "Export CSV",
    "Print",
  ]);

  const printItem = items.find(
    (item) => item.textContent?.trim() === "Print"
  );
  await act(async (): Promise<void> => {
    printItem?.click();
  });
  return printSpy;
}

// ---------------------------------------------------------------------------
// printAction
// ---------------------------------------------------------------------------

test("printAction is the Print menu item and opens the browser print dialog", (): void => {
  const printSpy = vi.fn();
  vi.stubGlobal("print", printSpy);

  const item = printAction();
  expect(item.id).toBe("print");
  expect(item.label).toBe("Print");
  expect(item.icon).toBe("fas fa-print");

  item.onClick();
  expect(printSpy).toHaveBeenCalledTimes(1);
});

// ---------------------------------------------------------------------------
// The three print surfaces
// ---------------------------------------------------------------------------

test("the Library export menu offers Print and it opens the print dialog", async (): Promise<void> => {
  mocks.items = [
    makeItem({ id: "a", title: "Inception" }),
    makeItem({ id: "b", title: "Interstellar" }),
  ];
  mocks.users = [appUser];

  const surface = await mountSurface("/library");
  const printSpy = await openMenuAndPrint(surface);
  expect(printSpy).toHaveBeenCalledTimes(1);
  // Selecting the item closes the dropdown.
  expect(surface.querySelector(".export-menu__list")).toBeNull();
});

test("the Collection export menu offers Print and it opens the print dialog", async (): Promise<void> => {
  mocks.lists = [makeList({ id: "l1", name: "2026's 150" })];
  mocks.users = [appUser];

  const surface = await mountSurface("/collections/l1");
  const printSpy = await openMenuAndPrint(surface);
  expect(printSpy).toHaveBeenCalledTimes(1);
  expect(surface.querySelector(".export-menu__list")).toBeNull();
});

test("the Ranking export menu offers Print and it opens the print dialog", async (): Promise<void> => {
  mocks.rankings = [makeRanking({ id: "r1", name: "Top Movies" })];
  mocks.users = [appUser];

  const surface = await mountSurface("/rankings/r1");
  const printSpy = await openMenuAndPrint(surface);
  expect(printSpy).toHaveBeenCalledTimes(1);
  expect(surface.querySelector(".export-menu__list")).toBeNull();
});