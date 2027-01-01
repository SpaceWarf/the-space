// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useSearchParams } from "react-router";
import type { User as FirebaseUser } from "firebase/auth";
import { afterEach, beforeAll, afterAll, expect, test, vi } from "vitest";
import { DataProvider } from "../src/contexts/DataProvider";
import { FirestoreService } from "../src/services/firestore";
import {
  ITEM_EXPORT_COLUMNS,
  RANKING_EXPORT_COLUMNS,
} from "../src/components/export-csv";
import { Lists } from "../src/pages/lists/lists";
import { Rankings } from "../src/pages/rankings/rankings";
import { ListDetail } from "../src/pages/list-detail/list-detail";
import { RankingDetail } from "../src/pages/ranking-detail/ranking-detail";
import type { ListItemMetadata, List } from "../src/state/list";
import type { Ranking } from "../src/state/ranking";
import type { User } from "../src/state/user";

// The hub pages read through DataProvider's snapshot listeners; the mocked
// Firestore service delivers the mutable fixtures below.
const mocks = vi.hoisted(() => {
  // A deferred resolved by the delete-latency test so it can observe the
  // modal's pending state before the share-recipient fetch settles.
  let resolveRecipients: ((requests: unknown[]) => void) | null = null;
  const recipientsPromise = new Promise<unknown[]>((resolve) => {
    resolveRecipients = resolve;
  });
  return {
    lists: [] as List[],
    rankings: [] as Ranking[],
    users: [] as User[],
    shareRequests: [] as ShareRequest[],
    // Mutable so a test can seed recipient rankings and observe the owner
    // view's recipients'-rankings toggle (030).
    recipientRankings: [] as unknown[],
    createdLists: [] as Record<string, unknown>[],
    updatedLists: [] as { listId: string; data: Record<string, unknown> }[],
    resolveRecipients: (requests: unknown[]): void => {
      resolveRecipients?.(requests);
      resolveRecipients = null;
    },
    recipientsPromise,
  };
});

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
      callback: (items: unknown[]) => void
    ): (() => void) => {
      callback([]);
      return (): void => {};
    },
    subscribeToLists: (
      _id: string,
      callback: (lists: List[]) => void
    ): (() => void) => {
      callback(mocks.lists);
      return (): void => {};
    },
    subscribeToRankings: (
      _id: string,
      callback: (rankings: Ranking[]) => void
    ): (() => void) => {
      callback(mocks.rankings);
      return (): void => {};
    },
    // Share requests are mutable so hub tests can seed accepted incoming shares
    // (022: recipient copies surface in the rankings hub with an origin chip).
    subscribeToShareRequests: (
      _id: string,
      callback: (requests: ShareRequest[]) => void
    ): (() => void) => {
      callback(mocks.shareRequests);
      return (): void => {};
    },
    ...Object.fromEntries(
      ["FriendRequests", "Notifications", "SavedFilters"].map(
        (
          name: string
        ): [string, (_id: string, callback: (items: unknown[]) => void) => () => void] => [
          `subscribeTo${name}`,
          (_id: string, callback: (items: unknown[]) => void): (() => void) => {
            callback([]);
            return (): void => {};
          },
        ]
      )
    ),
    // The optimistic-reorder test drives this with a gated promise.
    updateRanking: vi.fn(async (): Promise<void> => {}),
    // RankingDetail's owner view subscribes to recipient rankings on mount;
    // the mutable fixture delivers them when seeded, so the recipients'
    // panel has content behind its toggle (030).
    subscribeToRecipientRankings: (
      _id: string,
      callback: (rankings: unknown[]) => void
    ): (() => void) => {
      callback(mocks.recipientRankings);
      return (): void => {};
    },
    subscribeToRanking: (
      _id: string,
      callback: (ranking: unknown) => void
    ): (() => void) => {
      callback(null);
      return (): void => {};
    },
    getShareRequestsByListId: vi.fn((): Promise<unknown[]> => {
      return mocks.recipientsPromise;
    }),
    getShareRequestsByRankingId: vi.fn(async (): Promise<unknown[]> => []),
    createList: vi.fn(
      async (
        _userId: string,
        listData: Record<string, unknown>
      ): Promise<unknown> => {
        mocks.createdLists.push(listData);
        return { id: "l-new", ...listData };
      }
    ),
    updateList: vi.fn(
      async (
        listId: string,
        listData: Record<string, unknown>
      ): Promise<void> => {
        mocks.updatedLists.push({ listId, data: listData });
      }
    ),
    // AnnouncementBanner subscribes once userData resolves (PageWrapper renders
    // it); deliver nothing so the banner stays hidden.
    subscribeToAnnouncement: (
      callback: (announcement: unknown) => void
    ): (() => void) => {
      callback(null);
      return (): void => {};
    },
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
// DataProvider keys its subscriptions off the firebase auth user's uid; the
// app-level User fixtures (with `id`) come from the mocked getUsers.
const firebaseUser: FirebaseUser = { uid: "user-1" } as FirebaseUser;
const user: User = { id: "user-1", name: "Me", code: "me" } as User;
const recipient: User = { id: "user-2", name: "Alice", code: "alice" } as User;

afterEach(async (): Promise<void> => {
  if (root) await act(async (): Promise<void> => root.unmount());
  root = null as unknown as Root;
  mocks.lists = [];
  mocks.rankings = [];
  mocks.users = [];
  mocks.shareRequests = [];
  mocks.recipientRankings = [];
  mocks.createdLists = [];
  mocks.updatedLists = [];
  localStorage.clear();
});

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

/**
 * Builds a collection-entry metadata fixture.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture entry
 */
function makeEntry(
  overrides: Partial<ListItemMetadata> & Pick<ListItemMetadata, "title">
): ListItemMetadata {
  return {
    tmdbId: 1,
    posterPath: null,
    mediaType: "movie",
    releaseDate: null,
    genres: [],
    ...overrides,
  };
}

/**
 * Probe component that mirrors the router's current `search` param into the
 * DOM, so tests can assert that typing in a hub's search box updates the URL.
 * @returns Nothing visible
 */
function SearchParamProbe() {
  const [searchParams] = useSearchParams();
  return (
    <div
      className="probe"
      data-search={searchParams.get("search") ?? ""}
    />
  );
}

/**
 * Mounts a hub or detail page inside DataProvider + MemoryRouter and returns
 * the host. Unmounts any previous root first so each mount starts clean.
 * @param entry - The initial router location (path + search)
 * @returns The mounted render host
 */
async function mountPage(entry: string): Promise<HTMLDivElement> {
  if (root) {
    await act(async (): Promise<void> => root.unmount());
  }
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <MemoryRouter initialEntries={[entry]}>
        <DataProvider firebaseUser={firebaseUser}>
          {/* Real routes so useParams-driven pages see their path params
              (e.g. RankingDetail's rankingId) exactly as in the app. */}
          <Routes>
            <Route path="/collections" element={<Lists />} />
            <Route path="/collections/:listId" element={<ListDetail />} />
            <Route path="/rankings" element={<Rankings />} />
            <Route path="/rankings/:rankingId" element={<RankingDetail />} />
          </Routes>
          <SearchParamProbe />
        </DataProvider>
      </MemoryRouter>
    );
  });
  return host;
}

/**
 * Collects the rendered card titles in DOM order.
 * @param host - The mounted render host
 * @returns The card title texts
 */
function cardTitles(host: HTMLElement): string[] {
  return Array.from(host.querySelectorAll(".entity-card__title")).map(
    (node): string => node.textContent ?? ""
  );
}

/**
 * Types a value into a React-controlled input by invoking the native value
 * setter and dispatching the input event React listens for.
 * @param input - The input element
 * @param value - The value to type
 */
async function typeIntoInput(
  input: HTMLInputElement,
  value: string
): Promise<void> {
  const nativeSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  await act(async (): Promise<void> => {
    nativeSetter?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

test("the collections hub search filters cards from the URL", async (): Promise<void> => {
  mocks.lists = [
    makeList({ id: "l1", name: "Favorites" }),
    makeList({ id: "l2", name: "Work Picks" }),
  ];
  mocks.users = [user];

  const host = await mountPage("/collections?search=favorites");
  expect(cardTitles(host)).toEqual(["Favorites"]);
});

test("the collections hub search matches item titles inside collections", async (): Promise<void> => {
  mocks.lists = [
    makeList({
      id: "l1",
      name: "My List",
      items: [makeEntry({ title: "Inception" })],
    }),
    makeList({
      id: "l2",
      name: "Other",
      items: [makeEntry({ title: "Interstellar" })],
    }),
  ];
  mocks.users = [user];

  // A search for an item title surfaces the collection containing it, even
  // though the collection's own name doesn't match.
  const host = await mountPage("/collections?search=inception");
  expect(cardTitles(host)).toEqual(["My List"]);
});

test("the rankings hub search filters cards from the URL", async (): Promise<void> => {
  mocks.rankings = [
    makeRanking({ id: "r1", name: "Top Movies" }),
    makeRanking({ id: "r2", name: "Comedy Night" }),
  ];
  mocks.users = [user];

  const host = await mountPage("/rankings?search=comedy");
  expect(cardTitles(host)).toEqual(["Comedy Night"]);
});

test("the rankings hub surfaces recipient copies with a 'from <sender>' chip", async (): Promise<void> => {
  mocks.users = [user, recipient];
  mocks.rankings = [
    makeRanking({ id: "r-mine", name: "My Top Movies" }),
    // A recipient copy: owned by me (userId == me) but seeded from Alice's
    // parent ranking (022).
    makeRanking({
      id: "r-copy",
      name: "Alice's Ranking",
      parentRankingId: "parent-1",
    }),
  ];
  mocks.shareRequests = [
    {
      id: "sr-1",
      fromUserId: "user-2",
      toUserId: "user-1",
      status: "accepted",
      rankingId: "parent-1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      deleted: false,
    },
  ];

  const host = await mountPage("/rankings");

  // The copy surfaces as its own card (default sort: alphabetical), carrying
  // exactly one origin chip naming the sender — my own ranking carries none.
  expect(cardTitles(host)).toEqual(["Alice's Ranking", "My Top Movies"]);
  const chips = host.querySelectorAll(".entity-card__origin-chip");
  expect(chips.length).toBe(1);
  expect(chips[0]?.textContent).toBe("from Alice");
});

test("the owner view collapses the recipients' rankings panel behind a toggle", async (): Promise<void> => {
  mocks.users = [user, recipient];
  mocks.rankings = [makeRanking({ id: "r1", name: "Top Movies" })];
  // An outgoing accepted share: I share r1 with Alice, so the owner view's
  // share count is nonzero and the recipients' panel exists to toggle.
  mocks.shareRequests = [
    {
      id: "sr-1",
      fromUserId: "user-1",
      toUserId: "user-2",
      status: "accepted",
      rankingId: "r1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      deleted: false,
    },
  ];
  mocks.recipientRankings = [
    makeRanking({
      id: "r-alice",
      name: "Alice's Ranking",
      userId: "user-2",
      parentRankingId: "r1",
    }),
  ];

  const host = await mountPage("/rankings/r1");

  // Collapsed by default: the toggle is present, the panel is not rendered.
  const toggle = host.querySelector<HTMLButtonElement>(
    ".ranking-detail__panel-toggle"
  );
  expect(toggle).not.toBeNull();
  expect(toggle?.getAttribute("aria-expanded")).toBe("false");
  expect(host.querySelector(".recipient-rankings-tabs")).toBeNull();
  // The collapsed toggle invites opening and carries the share count.
  expect(toggle?.textContent).toContain("Open recipients' rankings");
  expect(
    toggle?.querySelector(".ranking-detail__panel-toggle-badge")?.textContent
  ).toBe("1");

  // The toggle opens the panel with each sharee's ranking.
  await act(async (): Promise<void> => {
    toggle?.click();
  });
  expect(toggle?.getAttribute("aria-expanded")).toBe("true");
  expect(toggle?.textContent).toContain("Close recipients' rankings");
  expect(host.querySelector(".recipient-rankings-tabs")).not.toBeNull();
  const tabName = host.querySelector(".recipient-rankings-tabs__tab-name");
  expect(tabName?.textContent).toBe("Alice");

  // ...and collapses it again.
  await act(async (): Promise<void> => {
    toggle?.click();
  });
  expect(toggle?.getAttribute("aria-expanded")).toBe("false");
  expect(host.querySelector(".recipient-rankings-tabs")).toBeNull();
});

test("clicking an unranked item reorders optimistically and reverts a failed write", async (): Promise<void> => {
  mocks.users = [user];
  mocks.rankings = [
    makeRanking({
      id: "r1",
      name: "Top Movies",
      items: [],
      unrankedItems: [makeEntry({ title: "Inception", tmdbId: 27205 })],
    }),
  ];

  // A write that stays pending until the test rejects it: the UI must already
  // reflect the move before the write settles (optimistic, 022).
  let rejectWrite: ((error: Error) => void) | null = null;
  const writeGate = new Promise<void>((resolve, reject): void => {
    void resolve;
    rejectWrite = reject;
  });
  vi.mocked(FirestoreService.updateRanking).mockReturnValueOnce(
    writeGate as unknown as ReturnType<typeof FirestoreService.updateRanking>
  );

  // Capture the error toast the revert path fires.
  const toasts: Array<{ message: string; type: string }> = [];
  const onToast = (event: Event): void => {
    const detail = (event as CustomEvent).detail as {
      message: string;
      type: string;
    };
    toasts.push(detail);
  };
  window.addEventListener("show-toast", onToast);
  const errorSpy = vi
    .spyOn(console, "error")
    .mockImplementation((): void => undefined);

  try {
    const host = await mountPage("/rankings/r1");
    expect(host.querySelectorAll(".ranking-detail__item").length).toBe(0);
    expect(host.querySelectorAll(".ranking-detail__unranked-item").length).toBe(1);
    // Nothing is shared out of this ranking: no recipients' panel toggle.
    expect(host.querySelector(".ranking-detail__panel-toggle")).toBeNull();

    const unrankedItem = host.querySelector(".ranking-detail__unranked-item");
    await act(async (): Promise<void> => {
      unrankedItem?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    // Optimistic: the item sits in the ranked section while the write is
    // still pending — no round trip waited on.
    expect(host.querySelectorAll(".ranking-detail__item").length).toBe(1);
    expect(host.querySelectorAll(".ranking-detail__unranked-item").length).toBe(0);

    // The write fails: local state reverts and the error toasts.
    await act(async (): Promise<void> => {
      rejectWrite?.(new Error("write failed"));
      for (let i = 0; i < 10; i += 1) {
        await Promise.resolve();
      }
    });

    expect(host.querySelectorAll(".ranking-detail__item").length).toBe(0);
    expect(host.querySelectorAll(".ranking-detail__unranked-item").length).toBe(1);
    expect(toasts.length).toBe(1);
    expect(toasts[0]?.type).toBe("error");
    expect(toasts[0]?.message).toBe("write failed");
  } finally {
    window.removeEventListener("show-toast", onToast);
    errorSpy.mockRestore();
  }
});

test("typing in a hub search box updates the URL", async (): Promise<void> => {
  mocks.lists = [makeList({ id: "l1", name: "Favorites" })];
  mocks.users = [user];

  const host = await mountPage("/collections");
  const probe = document.querySelector(".probe");
  expect(probe?.getAttribute("data-search")).toBe("");

  const input = host.querySelector<HTMLInputElement>(
    ".entity-index__search-input"
  );
  expect(input).not.toBeNull();
  await typeIntoInput(input as HTMLInputElement, "fav");

  expect(probe?.getAttribute("data-search")).toBe("fav");
});

test("the collections hub sorts pinned-first by default and by recency when chosen", async (): Promise<void> => {
  mocks.lists = [
    makeList({
      id: "l1",
      name: "Zed",
      pinned: true,
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    }),
    makeList({
      id: "l2",
      name: "Alpha",
      updatedAt: new Date("2026-03-01T00:00:00.000Z"),
    }),
    makeList({
      id: "l3",
      name: "Mid",
      updatedAt: new Date("2026-02-01T00:00:00.000Z"),
    }),
  ];
  mocks.users = [user];

  // Default: pinned first, then alphabetical by name.
  const host = await mountPage("/collections");
  expect(cardTitles(host)).toEqual(["Zed", "Alpha", "Mid"]);

  // Switch to "Recently updated": recency order (name tiebreak).
  const trigger = host.querySelector<HTMLButtonElement>(".sort-menu__trigger");
  await act(async (): Promise<void> => {
    trigger?.click();
  });
  const updatedOption = Array.from(
    host.querySelectorAll<HTMLButtonElement>(".sort-menu__option")
  ).find((button): boolean =>
    (button.textContent ?? "").includes("Recently updated")
  );
  await act(async (): Promise<void> => {
    updatedOption?.click();
  });
  expect(cardTitles(host)).toEqual(["Alpha", "Mid", "Zed"]);

  // The choice persists across a remount.
  expect(localStorage.getItem("space.collections.sort")).toBe(
    JSON.stringify("updated")
  );
  const remounted = await mountPage("/collections");
  expect(cardTitles(remounted)).toEqual(["Alpha", "Mid", "Zed"]);
});

test("the delete modal opens immediately while share recipients resolve", async (): Promise<void> => {
  mocks.lists = [makeList({ id: "l1", name: "Favorites" })];
  mocks.users = [user, recipient];

  const host = await mountPage("/collections");

  // Open the card's kebab menu and choose Delete.
  const menuButton = host.querySelector<HTMLButtonElement>(
    ".entity-card__menu-button"
  );
  await act(async (): Promise<void> => {
    menuButton?.click();
  });
  // The menu items are portaled to document.body, so query there.
  const deleteItem = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".entity-card__menu-item")
  ).find((button): boolean => (button.textContent ?? "").includes("Delete"));
  await act(async (): Promise<void> => {
    deleteItem?.click();
  });

  // The modal is open immediately, without waiting for the recipient fetch.
  expect(host.querySelector(".confirm-modal")).not.toBeNull();
  // While the fetch is pending, the modal says so.
  expect(host.textContent).toContain("Loading share recipients...");

  // Once the fetch settles, the recipients appear.
  await act(async (): Promise<void> => {
    mocks.resolveRecipients([
      {
        id: "s1",
        fromUserId: "user-1",
        toUserId: "user-2",
        status: "accepted",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
        deleted: false,
      },
    ]);
  });
  expect(host.textContent).toContain("Alice");
});

test("both detail pages' not-found states offer a way home", async (): Promise<void> => {
  mocks.lists = [];
  mocks.rankings = [];
  mocks.users = [user];

  const listHost = await mountPage("/collections/missing");
  expect(listHost.textContent).toContain("List not found");
  const listLink = listHost.querySelector<HTMLAnchorElement>(
    ".list-detail__not-found a"
  );
  expect(listLink?.getAttribute("href")).toBe("/collections");

  const rankingHost = await mountPage("/rankings/missing");
  expect(rankingHost.textContent).toContain("Ranking not found");
  const rankingLink = rankingHost.querySelector<HTMLAnchorElement>(
    ".ranking-detail__not-found a"
  );
  expect(rankingLink?.getAttribute("href")).toBe("/rankings");
});

test("the create modal captures a description and it reaches createList", async (): Promise<void> => {
  mocks.users = [user];

  const host = await mountPage("/collections");

  // Open the create modal and fill both fields.
  const createButton = Array.from(
    host.querySelectorAll<HTMLButtonElement>("button")
  ).find((button): boolean =>
    (button.textContent ?? "").includes("Create Collection")
  );
  await act(async (): Promise<void> => {
    createButton?.click();
  });

  const nameInput = host.querySelector<HTMLInputElement>("#list-name");
  const descriptionInput = host.querySelector<HTMLInputElement>(
    "#list-description"
  );
  expect(nameInput).not.toBeNull();
  expect(descriptionInput).not.toBeNull();
  await typeIntoInput(nameInput as HTMLInputElement, "Cozy Nights");
  await typeIntoInput(descriptionInput as HTMLInputElement, "Movies for rainy evenings");

  // Submit via the footer's submit button.
  const submitButton = host.querySelector<HTMLButtonElement>(
    'button[type="submit"]'
  );
  await act(async (): Promise<void> => {
    submitButton?.click();
  });

  expect(mocks.createdLists).toHaveLength(1);
  expect(mocks.createdLists[0]).toMatchObject({
    name: "Cozy Nights",
    description: "Movies for rainy evenings",
  });
});

test("an empty description is stored as the empty string so edits can clear it", async (): Promise<void> => {
  mocks.lists = [makeList({ id: "l1", name: "Favorites", description: "Old" })];
  mocks.users = [user];

  const host = await mountPage("/collections");

  // Open the edit modal for the collection: the description field starts
  // with the stored value.
  const menuButton = host.querySelector<HTMLButtonElement>(
    ".entity-card__menu-button"
  );
  await act(async (): Promise<void> => {
    menuButton?.click();
  });
  // The menu items are portaled to document.body, so query there.
  const editItem = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".entity-card__menu-item")
  ).find((button): boolean => (button.textContent ?? "").includes("Edit"));
  await act(async (): Promise<void> => {
    editItem?.click();
  });

  const descriptionInput = host.querySelector<HTMLInputElement>(
    "#list-description"
  );
  expect(descriptionInput).not.toBeNull();
  expect((descriptionInput as HTMLInputElement).value).toBe("Old");

  // Clear it and save.
  await typeIntoInput(descriptionInput as HTMLInputElement, "");
  const submitButton = host.querySelector<HTMLButtonElement>(
    'button[type="submit"]'
  );
  await act(async (): Promise<void> => {
    submitButton?.click();
  });

  expect(mocks.updatedLists).toHaveLength(1);
  expect(mocks.updatedLists[0]).toMatchObject({
    listId: "l1",
    data: { name: "Favorites", description: "" },
  });
});

test("collection descriptions render on the card and are searchable", async (): Promise<void> => {
  mocks.lists = [
    makeList({
      id: "l1",
      name: "Cozy Nights",
      description: "Movies for rainy evenings",
    }),
    makeList({ id: "l2", name: "No Description" }),
  ];
  mocks.users = [user];

  // The description shows on the card; the description-less card renders no
  // description element at all.
  const host = await mountPage("/collections");
  const descriptions = Array.from(
    host.querySelectorAll(".entity-card__description")
  ).map((node): string => node.textContent ?? "");
  expect(descriptions).toEqual(["Movies for rainy evenings"]);

  // The hub search matches descriptions (018 coordinates with 017's search).
  const searchHost = await mountPage("/collections?search=rainy");
  expect(cardTitles(searchHost)).toEqual(["Cozy Nights"]);
});

test("the collection detail export trigger is a dropdown that opens the export modal", async (): Promise<void> => {
  mocks.users = [user];
  mocks.lists = [
    makeList({
      id: "l1",
      name: "Favourites",
      items: [makeEntry({ title: "Dune", tmdbId: 1 })],
    }),
  ];

  await mountPage("/collections/l1");

  // The header's export trigger is the dropdown; it starts closed.
  const trigger = document.querySelector<HTMLButtonElement>(
    ".export-menu__trigger"
  );
  expect(trigger).not.toBeNull();
  expect(trigger?.getAttribute("aria-expanded")).toBe("false");

  await act(async (): Promise<void> => {
    trigger?.click();
  });
  expect(trigger?.getAttribute("aria-expanded")).toBe("true");
  const csvItem = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".export-menu__item")
  ).find((button): boolean => (button.textContent ?? "").includes("Export CSV"));
  expect(csvItem).toBeDefined();

  // Selecting the item closes the dropdown and opens the export modal.
  await act(async (): Promise<void> => {
    csvItem?.click();
  });
  expect(document.querySelector(".export-menu__list")).toBeNull();
  expect(document.querySelector(".base-modal__title")?.textContent).toBe(
    "Export Collection"
  );
  expect(document.querySelector(".export-csv__count")?.textContent).toBe(
    "1 row will be exported"
  );
});

// ---------------------------------------------------------------------------
// Card-menu CSV export (024)
// ---------------------------------------------------------------------------

/**
 * Stubs URL.createObjectURL / URL.revokeObjectURL (jsdom lacks them).
 * @returns The createObjectURL spy (its first call's first argument is the Blob)
 */
function stubObjectURL(): { createObjectURL: ReturnType<typeof vi.fn> } {
  const createObjectURL = vi.fn((): string => "blob:stub");
  const revokeObjectURL = vi.fn();
  Object.defineProperty(URL, "createObjectURL", {
    value: createObjectURL,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    value: revokeObjectURL,
    configurable: true,
    writable: true,
  });
  return { createObjectURL };
}

/**
 * Reads a Blob's text content (jsdom's Blob has no .text()).
 * @param blob - The blob to read
 * @returns The decoded text (BOM included)
 */
function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (): void =>
      resolve(
        new TextDecoder("utf-8", { ignoreBOM: true }).decode(
          reader.result as ArrayBuffer
        )
      );
    reader.onerror = (): void => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Opens the first card's kebab menu and clicks the item with the given label.
 * @param label - The menu item's visible label
 */
async function clickCardMenuItem(label: string): Promise<void> {
  const menuButton = document.querySelector<HTMLButtonElement>(
    ".entity-card__menu-button"
  );
  await act(async (): Promise<void> => {
    menuButton?.click();
  });
  // The menu items are portaled to document.body, so query there.
  const item = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".entity-card__menu-item")
  ).find((button): boolean => (button.textContent ?? "").includes(label));
  await act(async (): Promise<void> => {
    item?.click();
  });
}

test("the collection card menu exports its entries in collection order", async (): Promise<void> => {
  mocks.users = [user];
  mocks.lists = [
    makeList({
      id: "l1",
      name: "Favourites",
      items: [
        makeEntry({
          title: "Dune",
          tmdbId: 1,
          releaseDate: "2021-10-22",
          genres: [{ id: 878, name: "Sci-Fi" }],
        }),
        makeEntry({ title: "Severance", tmdbId: 2, mediaType: "tv", seasonNumber: 1 }),
      ],
    }),
  ];
  const { createObjectURL } = stubObjectURL();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    (): void => {}
  );

  const host = await mountPage("/collections");
  await clickCardMenuItem("Export CSV");

  // The export modal opens with the collection's rows, one per entry.
  expect(document.querySelector(".base-modal__title")?.textContent).toBe(
    "Export Collection"
  );
  expect(document.querySelector(".export-csv__count")?.textContent).toBe(
    "2 rows will be exported"
  );

  // Export: downloads one CSV row per entry, in collection order.
  await act(async (): Promise<void> => {
    const exportButton = Array.from(
      document.querySelectorAll<HTMLButtonElement>("button")
    ).find((button): boolean => button.textContent?.trim() === "Export CSV");
    exportButton?.click();
  });

  expect(createObjectURL).toHaveBeenCalledTimes(1);
  const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
  const text = await readBlob(blob);
  const lines = text.replace(/^\uFEFF/, "").split("\r\n");
  expect(lines[0]).toBe(ITEM_EXPORT_COLUMNS.map((column) => column.label).join(","));
  expect(lines).toHaveLength(3);
  expect(lines[1]?.startsWith("Dune,Movie,2021-10-22,2021,")).toBe(true);
  expect(lines[2]?.startsWith("Severance,TV,")).toBe(true);

  // The modal closes after a successful download.
  expect(document.querySelector(".base-modal")).toBeNull();
  expect(host).toBeTruthy();
});

test("the ranking card menu exports ranked items in rank order", async (): Promise<void> => {
  mocks.users = [user];
  mocks.rankings = [
    makeRanking({
      id: "r1",
      name: "Best Of",
      items: [
        makeEntry({ title: "Dune", tmdbId: 1 }),
        makeEntry({ title: "Alien", tmdbId: 2 }),
      ],
      unrankedItems: [makeEntry({ title: "Zzz", tmdbId: 3 })],
    }),
  ];
  const { createObjectURL } = stubObjectURL();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    (): void => {}
  );

  await mountPage("/rankings");
  await clickCardMenuItem("Export CSV");

  expect(document.querySelector(".base-modal__title")?.textContent).toBe(
    "Export Ranking"
  );
  // Unranked items are not part of the ranking's order, so they are excluded.
  expect(document.querySelector(".export-csv__count")?.textContent).toBe(
    "2 rows will be exported"
  );

  await act(async (): Promise<void> => {
    const exportButton = Array.from(
      document.querySelectorAll<HTMLButtonElement>("button")
    ).find((button): boolean => button.textContent?.trim() === "Export CSV");
    exportButton?.click();
  });

  expect(createObjectURL).toHaveBeenCalledTimes(1);
  const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
  const text = await readBlob(blob);
  const lines = text.replace(/^\uFEFF/, "").split("\r\n");
  expect(lines[0]).toBe(RANKING_EXPORT_COLUMNS.map((column) => column.label).join(","));
  expect(lines).toHaveLength(3);
  // Rank leads each row: 1, then 2, in ranking order.
  expect(lines[1]?.startsWith("1,Dune,")).toBe(true);
  expect(lines[2]?.startsWith("2,Alien,")).toBe(true);
});

test("the collection card menu keeps Export CSV ahead of the destructive actions", async (): Promise<void> => {
  mocks.users = [user];
  mocks.lists = [makeList({ id: "l1", name: "Favorites" })];

  const host = await mountPage("/collections");
  const menuButton = host.querySelector<HTMLButtonElement>(
    ".entity-card__menu-button"
  );
  await act(async (): Promise<void> => {
    menuButton?.click();
  });
  const labels = Array.from(
    document.querySelectorAll<HTMLButtonElement>(".entity-card__menu-item")
  ).map((button): string => button.textContent ?? "");
  const exportIndex = labels.findIndex((label) => label.includes("Export CSV"));
  const deleteIndex = labels.findIndex((label) => label.includes("Delete"));
  expect(exportIndex).toBeGreaterThanOrEqual(0);
  expect(deleteIndex).toBeGreaterThanOrEqual(0);
  expect(exportIndex).toBeLessThan(deleteIndex);
});
