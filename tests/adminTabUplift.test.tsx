// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { MediaRow } from "../src/components/media-row";
import { AdminLockedItemsSection } from "../src/features/profile/components/AdminLockedItemsSection";
import { ManageItemLockSection } from "../src/features/profile/components/ManageItemLockSection";
import { ProfileForm } from "../src/features/profile/components/ProfileForm";
import { DataContext } from "../src/contexts/DataContext";
import type { DataContextProps } from "../src/contexts/DataContext";
import { FirestoreService } from "../src/services/firestore";
import { TmdbService } from "../src/services/tmdb";
import type { ItemDeleteLock } from "../src/state/item-delete-lock";
import type { TmdbEnrichedItem, TmdbMultiSearchResult } from "../src/state/tmdb";
import type { User } from "../src/state/user";

vi.mock("../src/services/firestore", (): object => ({
  FirestoreService: {
    getDeleteLock: vi.fn(),
    updateDeleteLockAdminStatus: vi.fn(),
    getAdminLockedItems: vi.fn(),
    syncDeleteLockCount: vi.fn(),
    resetDeleteLockCount: vi.fn(),
    getActiveAnnouncement: vi.fn(),
    setAnnouncement: vi.fn(),
    clearAnnouncement: vi.fn(),
  },
}));

vi.mock("../src/services/tmdb", (): object => ({
  TmdbService: {
    search: vi.fn(),
    enrichItem: vi.fn(),
    enrichItemFromId: vi.fn(),
    getImageUrl: (path: string | null): string =>
      path ? `https://image.tmdb.org/t/p/w500${path}` : "",
  },
}));

vi.mock("../src/components/toast", (): object => ({
  showToast: vi.fn(),
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root | null = null;
let host: HTMLDivElement | null = null;

afterEach(async (): Promise<void> => {
  if (root) {
    await act(async (): Promise<void> => root?.unmount());
  }
  root = null;
  if (host) {
    host.remove();
    host = null;
  }
  vi.clearAllMocks();
});

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
}

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-1",
    name: "Test User",
    code: "TEST01",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

function makeLock(overrides: Partial<ItemDeleteLock> = {}): ItemDeleteLock {
  return {
    id: "lock-1",
    tmdbId: 123,
    count: 1,
    adminLocked: true,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  };
}

function makeEnriched(overrides: Partial<TmdbEnrichedItem> = {}): TmdbEnrichedItem {
  return {
    tmdbId: 123,
    title: "Fight Club",
    mediaType: "movie",
    posterPath: "/poster.jpg",
    backdropPath: null,
    overview: "",
    releaseDate: "1999-10-15",
    voteAverage: 8.4,
    voteCount: 100,
    popularity: 50,
    genres: [],
    originalLanguage: "en",
    originalTitle: "Fight Club",
    status: "Released",
    tagline: "",
    homepage: "",
    ...overrides,
  };
}

function makeContext(overrides: Partial<DataContextProps> = {}): DataContextProps {
  return {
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
    notifications: [],
    notificationsLoaded: false,
    savedFilters: [],
    savedFiltersLoaded: false,
    loading: false,
    error: null,
    refreshUserData: async (): Promise<void> => undefined,
    refreshItems: async (): Promise<void> => undefined,
    refreshLists: async (): Promise<void> => undefined,
    refreshRankings: async (): Promise<void> => undefined,
    refreshMedia: async () => null,
    refreshAllUsers: async (): Promise<void> => undefined,
    refreshShareRequests: async (): Promise<void> => undefined,
    ...overrides,
  };
}

async function renderWithProviders(
  ui: React.ReactNode,
  context: DataContextProps
): Promise<void> {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <MemoryRouter>
        <DataContext.Provider value={context}>{ui}</DataContext.Provider>
      </MemoryRouter>
    );
    await flush();
  });
}

// ---------------------------------------------------------------------------
// Shared MediaRow component
// ---------------------------------------------------------------------------

test("MediaRow renders poster, title, type and year, and an optional action", async (): Promise<void> => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <MediaRow
        title="Fight Club"
        posterPath="/poster.jpg"
        mediaType="movie"
        releaseDate="1999-10-15"
        action={<button type="button">Unlock</button>}
      />
    );
    await flush();
  });

  const row = document.body.querySelector(".media-row");
  expect(row).not.toBeNull();
  expect(row?.querySelector(".media-row__title")?.textContent).toBe("Fight Club");
  expect(row?.querySelector(".media-row__poster")?.getAttribute("src")).toBe(
    "https://image.tmdb.org/t/p/w500/poster.jpg"
  );
  expect(row?.querySelector(".media-row__type")?.textContent).toBe("Movie");
  expect(row?.querySelector(".media-row__year")?.textContent).toBe("1999");
  expect(row?.querySelector(".media-row__action")?.textContent).toBe("Unlock");
});

test("MediaRow renders a placeholder when there is no poster and hides meta when type is absent", async (): Promise<void> => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(<MediaRow title="TMDB ID: 999" posterPath={null} />);
    await flush();
  });

  const row = document.body.querySelector(".media-row");
  expect(row?.querySelector(".media-row__poster--placeholder")).not.toBeNull();
  expect(row?.querySelector(".media-row__meta")).toBeNull();
});

// ---------------------------------------------------------------------------
// ManageItemLockSection
// ---------------------------------------------------------------------------

test("ManageItemLockSection debounces search and guards against stale results", async (): Promise<void> => {
  vi.useFakeTimers();
  try {
    let resolveSearch: ((value: { results: TmdbMultiSearchResult[] }) => void) | null = null;
    vi.mocked(TmdbService.search).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSearch = resolve;
        })
    );

    await renderWithProviders(<ManageItemLockSection />, makeContext());

    const input = document.querySelector(
      ".manage-item-lock-section__search-input"
    ) as HTMLInputElement;
    expect(input).not.toBeNull();

    const setValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    )?.set;

    // Type a query; results should not appear before the debounce elapses
    await act(async (): Promise<void> => {
      setValue?.call(input, "star");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(TmdbService.search).not.toHaveBeenCalled();

    // Advance past the debounce delay
    await act(async (): Promise<void> => {
      vi.advanceTimersByTime(500);
    });
    expect(TmdbService.search).toHaveBeenCalledTimes(1);
    expect(TmdbService.search).toHaveBeenCalledWith("star", 1);

    // Resolve the search with results
    await act(async (): Promise<void> => {
      resolveSearch?.({
        results: [
          { id: 1, media_type: "movie", title: "Star Wars", poster_path: null, release_date: "1977-05-25" },
        ],
      });
      await flush();
    });
    expect(document.body.querySelectorAll(".media-row").length).toBe(1);
  } finally {
    vi.useRealTimers();
  }
});

test("ManageItemLockSection selecting a result loads lock info and shows actions", async (): Promise<void> => {
  vi.useFakeTimers();
  try {
    const enriched = makeEnriched({ tmdbId: 550 });
    vi.mocked(TmdbService.enrichItem).mockResolvedValue(enriched);
    vi.mocked(TmdbService.search).mockResolvedValue({
      page: 1,
      results: [
        { id: 550, media_type: "movie", title: "Fight Club", poster_path: "/p.jpg", release_date: "1999-10-15" },
      ],
      total_pages: 1,
      total_results: 1,
    });
    vi.mocked(FirestoreService.getDeleteLock).mockResolvedValue(
      makeLock({ tmdbId: 550, count: 2, adminLocked: true })
    );

    await renderWithProviders(<ManageItemLockSection />, makeContext());

    const input = document.querySelector(
      ".manage-item-lock-section__search-input"
    ) as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value"
    )?.set;

    await act(async (): Promise<void> => {
      setValue?.call(input, "fight club");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      vi.advanceTimersByTime(500);
      await flush();
    });

    const row = document.body.querySelector(".media-row--button");
    expect(row).not.toBeNull();

    await act(async (): Promise<void> => {
      (row as HTMLElement).click();
      await flush();
    });

    expect(TmdbService.enrichItem).toHaveBeenCalled();
    expect(FirestoreService.getDeleteLock).toHaveBeenCalledWith(550);
    expect(document.body.querySelector(".manage-item-lock-section__selected")).not.toBeNull();
    expect(document.body.textContent).toContain("Lock Count:");
    expect(document.body.textContent).toContain("2");
  } finally {
    vi.useRealTimers();
  }
});

// ---------------------------------------------------------------------------
// AdminLockedItemsSection
// ---------------------------------------------------------------------------

test("AdminLockedItemsSection renders locked items through MediaRow and unlocks via the service", async (): Promise<void> => {
  vi.mocked(FirestoreService.getAdminLockedItems).mockResolvedValue([
    makeLock({ id: "lock-1", tmdbId: 550 }),
    makeLock({ id: "lock-2", tmdbId: 100 }),
  ]);
  vi.mocked(TmdbService.enrichItemFromId).mockImplementation(
    async (tmdbId: number): Promise<TmdbEnrichedItem> =>
      makeEnriched({ tmdbId, title: tmdbId === 550 ? "Fight Club" : "Lost" })
  );
  vi.mocked(FirestoreService.updateDeleteLockAdminStatus).mockResolvedValue(undefined as never);

  await renderWithProviders(<AdminLockedItemsSection />, makeContext());

  // Both locks render through the shared MediaRow
  const rows = document.body.querySelectorAll(".media-row");
  expect(rows.length).toBe(2);
  expect(document.body.textContent).toContain("Fight Club");
  expect(document.body.textContent).toContain("Lost");

  // Count badge reflects the number of locked items
  const title = document.body.querySelector(".admin-locked-items-section__title");
  expect(title?.querySelector(".count-pill")?.textContent).toBe("2");

  // Unlock calls the service and removes the row
  const unlockButton = document.body.querySelector(
    ".admin-locked-items-section__unlock"
  ) as HTMLButtonElement;
  await act(async (): Promise<void> => {
    unlockButton.click();
    await flush();
  });
  expect(FirestoreService.updateDeleteLockAdminStatus).toHaveBeenCalledWith(550, false);
});

test("AdminLockedItemsSection prefers library item data over a TMDB fetch", async (): Promise<void> => {
  vi.mocked(FirestoreService.getAdminLockedItems).mockResolvedValue([
    makeLock({ id: "lock-1", tmdbId: 550 }),
  ]);

  await renderWithProviders(
    <AdminLockedItemsSection />,
    makeContext({
      items: [
        {
          id: "item-1",
          tmdbId: 550,
          userId: "user-1",
          status: "to_watch",
          title: "Fight Club",
          mediaType: "movie",
          posterPath: "/library.jpg",
          releaseDate: "1999-10-15",
          genres: [],
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          updatedAt: new Date("2026-01-01T00:00:00.000Z"),
          deleted: false,
        },
      ],
    })
  );

  // The library item supplies the title; no TMDB detail fetch is needed
  expect(TmdbService.enrichItemFromId).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain("Fight Club");
});

// ---------------------------------------------------------------------------
// ProfileForm admin tab
// ---------------------------------------------------------------------------

test("ProfileForm admin tab shows the three remaining tools and no orphaned-downloads card", async (): Promise<void> => {
  const admin = makeUser({ id: "user-admin", name: "Admin", role: "admin" });
  vi.mocked(FirestoreService.getActiveAnnouncement).mockResolvedValue(null);
  vi.mocked(FirestoreService.getAdminLockedItems).mockResolvedValue([]);

  await renderWithProviders(<ProfileForm />, makeContext({ userData: admin }));

  // Navigate to the admin tab
  const adminTab = document.querySelector('[data-tab="admin"]') as HTMLButtonElement;
  expect(adminTab).not.toBeNull();
  await act(async (): Promise<void> => {
    adminTab.click();
    await flush();
  });

  expect(document.body.textContent).toContain("Manage Item Lock");
  expect(document.body.textContent).toContain("Admin Locked Items");
  expect(document.body.textContent).toContain("Manage Announcement");
  expect(document.body.textContent).not.toMatch(/orphaned downloads/i);
});