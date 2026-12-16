// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import type { User } from "firebase/auth";
import { afterEach, beforeAll, afterAll, expect, test, vi } from "vitest";
import { DataProvider } from "../src/contexts/DataProvider";
import { ListCard } from "../src/features/lists/components/ListCard";
import { AlmostCompletedCollections } from "../src/features/home/components/AlmostCompletedCollections";
import { HomeStats } from "../src/features/home/components/HomeStats";
import { Home } from "../src/pages/home/home";
import { useLibraryFilterState } from "../src/hooks/useLibraryFilterState";
import type { Item, ItemStatus } from "../src/state/item";
import type { List, ListItemMetadata } from "../src/state/list";

// Mutable fixtures the mocked Firestore service reads from, so each test can
// control what the snapshot listeners deliver. vi.hoisted keeps them available
// to the hoisted vi.mock factory.
const mocks = vi.hoisted(() => ({
  items: [] as Item[],
  lists: [] as List[],
  itemsSilent: false,
}));

vi.mock("../src/services/functions", (): object => ({
  getMediaData: vi.fn(async (): Promise<{ data: { seerr: { items: unknown[]; error: string | null } } }> => ({
    data: { seerr: { items: [], error: null } },
  })),
  getSonarrAvailability: vi.fn(async (): Promise<{ items: unknown[]; error: string | null }> => ({ items: [], error: null })),
}));

vi.mock("../src/services/firestore", (): object => ({
  FirestoreService: {
    getUsers: vi.fn(async (): Promise<unknown[]> => []),
    backfillWatchedAt: vi.fn(async (): Promise<number> => 0),
    subscribeToItems: (_id: string, callback: (items: Item[]) => void): (() => void) => {
      if (!mocks.itemsSilent) {
        callback(mocks.items);
      }
      return (): void => {};
    },
    subscribeToLists: (_id: string, callback: (lists: List[]) => void): (() => void) => {
      callback(mocks.lists);
      return (): void => {};
    },
    ...Object.fromEntries(["Rankings", "FriendRequests", "ShareRequests", "Notifications", "SavedFilters"].map((name: string): [string, (_id: string, callback: (items: unknown[]) => void) => () => void] =>
      [`subscribeTo${name}`, (_id: string, callback: (items: unknown[]) => void): (() => void) => {
        callback([]);
        return (): void => {};
      }],
    )),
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

let root: Root;
const user: User = { uid: "user-1" } as User;

afterEach(async (): Promise<void> => {
  if (root) await act(async (): Promise<void> => root.unmount());
  mocks.items = [];
  mocks.lists = [];
  mocks.itemsSilent = false;
});

/**
 * Builds a full library Item fixture with sensible defaults.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture item
 */
function makeItem(overrides: Partial<Item> & Pick<Item, "id" | "tmdbId" | "mediaType">): Item {
  return {
    userId: "user-1",
    title: "Item",
    status: "to_watch" satisfies ItemStatus,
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
 * Builds a collection (List) fixture.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture list
 */
function makeList(overrides: Partial<List> & Pick<List, "id">): List {
  return {
    userId: "user-1",
    name: "Collection",
    items: [],
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

/**
 * Builds a collection-entry metadata fixture.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture metadata
 */
function makeEntry(
  overrides: Partial<ListItemMetadata> & Pick<ListItemMetadata, "tmdbId" | "mediaType">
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
 * Renders a component inside a DataProvider + MemoryRouter and returns the host.
 * @param element - The component to render
 * @param initialEntry - The initial router location
 * @returns The mounted render host
 */
async function renderWithProviders(
  element: React.ReactElement,
  initialEntry = "/"
): Promise<HTMLDivElement> {
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <DataProvider firebaseUser={user}>{element}</DataProvider>
      </MemoryRouter>
    );
  });
  return host;
}

test("ListCard stats match collection entries by full identity, not tmdbId alone", async (): Promise<void> => {
  // A collection containing only season 1 of a show; the library also holds
  // season 2 (watched). The old tmdbId-only match counted both seasons.
  mocks.items = [
    makeItem({ id: "item-1", tmdbId: 100, mediaType: "tv", seasonNumber: 1, status: "watched" }),
    makeItem({ id: "item-2", tmdbId: 100, mediaType: "tv", seasonNumber: 2, status: "watched" }),
  ];
  mocks.lists = [
    makeList({ id: "list-1", items: [makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 1 })] }),
  ];

  const host = await renderWithProviders(<ListCard list={mocks.lists[0] ?? makeList({ id: "x" })} />);
  // Watched stat counts the collection's season-1 entry once, not both seasons.
  const watchedStat = [...host.querySelectorAll("[title]")].find(
    (el) => el.getAttribute("title") === "1 watched"
  );
  expect(watchedStat).toBeDefined();
  expect(host.querySelector('[title="2 watched"]')).toBeNull();
});

test("AlmostCompletedCollections counts completion per collection entry", async (): Promise<void> => {
  // Collection holds seasons 1-3 of a show; the library also holds season 4
  // (watched) which is NOT in the collection. The old tmdbId-only match pulled
  // season 4 into the stats, pushing completion to 100% and hiding the section.
  mocks.items = [
    makeItem({ id: "item-1", tmdbId: 100, mediaType: "tv", seasonNumber: 1, status: "watched" }),
    makeItem({ id: "item-2", tmdbId: 100, mediaType: "tv", seasonNumber: 2, status: "watched" }),
    makeItem({ id: "item-3", tmdbId: 100, mediaType: "tv", seasonNumber: 3, status: "to_watch" }),
    makeItem({ id: "item-4", tmdbId: 100, mediaType: "tv", seasonNumber: 4, status: "watched" }),
  ];
  mocks.lists = [
    makeList({
      id: "list-1",
      items: [
        makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 1 }),
        makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 2 }),
        makeEntry({ tmdbId: 100, mediaType: "tv", seasonNumber: 3 }),
      ],
    }),
  ];

  const host = await renderWithProviders(<AlmostCompletedCollections collections={mocks.lists} items={mocks.items} />);
  // With correct per-entry math the collection is 67% complete with 1 unwatched
  // item — it belongs in the section. With the old math it looked 100% complete.
  expect(host.textContent).toContain("Almost Completed Collections");
});

test("Home stat click-through lands on the Library with the matching filter", async (): Promise<void> => {
  let hookState: ReturnType<typeof useLibraryFilterState> | null = null;
  function FilterProbe(): null {
    hookState = useLibraryFilterState({
      items: [],
      defaultSort: "added_date_desc",
      sortStorageKey: "space.library.sort",
      groupByStorageKey: "space.library.groupBy",
      defaultGroupBy: "status",
    });
    return null;
  }

  /**
   * Mounts Home's stats at "/", clicks the named stat card, and returns the
   * Library filter state the click landed on. Each stat is checked from a
   * fresh mount because clicking navigates away from Home.
   */
  const clickStatAndReadFilters = async (
    label: string
  ): Promise<ReturnType<typeof useLibraryFilterState>> => {
    hookState = null;
    const host: HTMLDivElement = document.createElement("div");
    document.body.append(host);
    const localRoot = createRoot(host);
    await act(async (): Promise<void> => {
      localRoot.render(
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route
              path="/"
              element={
                <HomeStats
                  items={[
                    makeItem({ id: "item-1", tmdbId: 1, mediaType: "movie", status: "watched" }),
                    makeItem({ id: "item-2", tmdbId: 2, mediaType: "tv", status: "watching" }),
                    makeItem({ id: "item-3", tmdbId: 3, mediaType: "movie", status: "to_watch" }),
                  ]}
                />
              }
            />
            <Route path="/library" element={<FilterProbe />} />
          </Routes>
        </MemoryRouter>
      );
    });

    const button = [...host.querySelectorAll("button")].find(
      (candidate) => candidate.querySelector(".home-stats__label")?.textContent === label
    );
    if (!button) {
      throw new Error(`Stat card "${label}" was not rendered`);
    }
    await act(async (): Promise<void> => {
      button.click();
    });
    await act(async (): Promise<void> => {
      localRoot.unmount();
    });
    if (!hookState) {
      throw new Error(`Clicking "${label}" did not land on the Library route`);
    }
    return hookState;
  };

  // Watching stat → Library shows the watching filter.
  const watchingFilters = await clickStatAndReadFilters("Watching");
  expect(watchingFilters.statusFilterFromUrl).toBe("watching");

  // Movies stat → Library shows the movie filter.
  const moviesFilters = await clickStatAndReadFilters("Movies");
  expect(moviesFilters.filters.mediaTypeFilter).toBe("movie");

  // Total stat → Library with no filters.
  const totalFilters = await clickStatAndReadFilters("Total Items");
  expect(totalFilters.statusFilterFromUrl).toBeNull();
  expect(totalFilters.filters.mediaTypeFilter).toBe("all");
});

test("an empty library shows an empty state, not skeletons", async (): Promise<void> => {
  mocks.items = [];
  const host = await renderWithProviders(<Home />);
  expect(host.querySelector(".empty-state__title")?.textContent).toBe("Your library is empty");
  expect(host.querySelector(".home__skeleton-rows")).toBeNull();
});

test("a loading library shows skeletons, not the empty state", async (): Promise<void> => {
  mocks.itemsSilent = true;
  const host = await renderWithProviders(<Home />);
  expect(host.querySelector(".home__skeleton-rows")).not.toBeNull();
  expect(host.querySelector(".empty-state__title")).toBeNull();
});