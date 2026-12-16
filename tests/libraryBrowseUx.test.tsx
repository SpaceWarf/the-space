// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import type { User } from "firebase/auth";
import { afterEach, beforeAll, afterAll, expect, test, vi } from "vitest";
import { DataProvider } from "../src/contexts/DataProvider";
import { Library } from "../src/pages/library/library";
import { ViewControls } from "../src/components/view-controls/ViewControls";
import type { GroupByMode } from "../src/components/view-controls";
import type { Item } from "../src/state/item";
import type { ItemStatus } from "../src/state/item";

// The Library page reads its items through DataProvider's snapshot listeners;
// the mocked Firestore service delivers the mutable fixtures below.
const mocks = vi.hoisted(() => ({
  items: [] as Item[],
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
      callback(mocks.items);
      return (): void => {};
    },
    ...Object.fromEntries(["Lists", "Rankings", "FriendRequests", "ShareRequests", "Notifications", "SavedFilters"].map((name: string): [string, (_id: string, callback: (items: unknown[]) => void) => () => void] =>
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
  root = null as unknown as Root;
  mocks.items = [];
  localStorage.clear();
});

/**
 * Builds a library Item fixture with sensible defaults.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture item
 */
function makeItem(overrides: Partial<Item> & Pick<Item, "id">): Item {
  return {
    userId: "user-1",
    title: "Item",
    status: "to_watch" satisfies ItemStatus,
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
 * Mounts the Library page inside DataProvider + MemoryRouter and returns the
 * host. Unmounts any previous root first so each mount starts clean.
 * @param entry - The initial router location (path + search)
 * @returns The mounted render host
 */
async function mountLibrary(entry: string): Promise<HTMLDivElement> {
  if (root) {
    await act(async (): Promise<void> => root.unmount());
  }
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <MemoryRouter initialEntries={[entry]}>
        <DataProvider firebaseUser={user}>
          <Library />
        </DataProvider>
      </MemoryRouter>
    );
  });
  return host;
}

test("the result count appears only while a filter is active", async (): Promise<void> => {
  mocks.items = [
    makeItem({ id: "a", title: "Inception" }),
    makeItem({ id: "b", title: "Interstellar" }),
  ];

  // No filters: no count line.
  const unfiltered = await mountLibrary("/library");
  expect(unfiltered.querySelector(".library__result-count")).toBeNull();

  // A search narrows the library: the count reports X of the unfiltered size.
  const narrowed = await mountLibrary("/library?search=inception");
  expect(narrowed.querySelector(".library__result-count")?.textContent).toBe(
    "Showing 1 of 2 items"
  );

  // A search matching nothing still reports the true library size.
  const empty = await mountLibrary("/library?search=zzz");
  expect(empty.querySelector(".library__result-count")?.textContent).toBe(
    "Showing 0 of 2 items"
  );
});

test("the result count is a status region screen readers announce", async (): Promise<void> => {
  mocks.items = [makeItem({ id: "a", title: "Inception" })];
  const host = await mountLibrary("/library?search=inception");
  const count = host.querySelector(".library__result-count");
  expect(count?.getAttribute("role")).toBe("status");
});

test("a persisted genre grouping renders genre sections", async (): Promise<void> => {
  localStorage.setItem("space.library.groupBy", JSON.stringify("genre"));
  mocks.items = [
    makeItem({ id: "a", title: "Blend", genres: [{ id: 28, name: "Action" }] }),
    makeItem({ id: "b", title: "Laugh", genres: [{ id: 35, name: "Comedy" }] }),
  ];

  const host = await mountLibrary("/library");
  const titles = Array.from(
    host.querySelectorAll(".collapsible-section__title")
  ).map((node): string => node.textContent ?? "");
  expect(titles).toEqual(["Action", "Comedy"]);
});

test("an unknown persisted grouping falls back to status grouping", async (): Promise<void> => {
  // A value written by an older app version (or hand-edited storage) must not
  // break the toolbar: the page falls back to its default grouping.
  localStorage.setItem("space.library.groupBy", JSON.stringify("bogus"));
  mocks.items = [makeItem({ id: "a", title: "Inception" })];

  const host = await mountLibrary("/library");
  const titles = Array.from(
    host.querySelectorAll(".collapsible-section__title")
  ).map((node): string => node.textContent ?? "");
  expect(titles).toContain("To Watch");
  expect(titles).toContain("Watched");
});

test("the search input documents the fields the search matches", async (): Promise<void> => {
  const host = await mountLibrary("/library");
  const input = host.querySelector<HTMLInputElement>("#search");
  expect(input).not.toBeNull();
  expect(input?.placeholder).toBe("Search title, genre, director, year...");
});

test("ViewControls renders a group dropdown with one option per mode and emits changes", async (): Promise<void> => {
  const selected: GroupByMode[] = [];
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <ViewControls
        groupBy="status"
        onGroupByChange={(mode) => selected.push(mode)}
      />
    );
  });

  // The trigger shows the current mode, behind a "Group" micro-label.
  expect(host.querySelector(".sort-menu__label")?.textContent).toBe("Group");
  expect(host.querySelector(".sort-menu__value")?.textContent).toBe("Status");

  // Opening the dropdown reveals one option per grouping mode, in order.
  const trigger = host.querySelector<HTMLButtonElement>(
    ".sort-menu__trigger"
  );
  await act(async (): Promise<void> => {
    trigger?.click();
  });
  const labels = Array.from(host.querySelectorAll(".sort-menu__option")).map(
    (option): string => option.querySelector("span")?.textContent ?? ""
  );
  expect(labels).toEqual(["Status", "Genre", "Decade", "Type", "None"]);

  // Selecting an option emits the change and closes the menu.
  const genreOption = host.querySelectorAll<HTMLButtonElement>(
    ".sort-menu__option"
  )[1];
  await act(async (): Promise<void> => {
    genreOption?.click();
  });
  expect(selected).toEqual(["genre"]);
  expect(host.querySelector(".sort-menu__list")).toBeNull();
});

test("watched-date sort orders items by watchedAt, unwatched items last", async (): Promise<void> => {
  // Use flat (ungrouped) view so all items render in one grid regardless of
  // the status-section collapse state.
  localStorage.setItem("space.library.groupBy", JSON.stringify("none"));
  mocks.items = [
    makeItem({ id: "a", title: "Never", status: "to_watch" }),
    makeItem({ id: "b", title: "Oldest", status: "watched", watchedAt: new Date("2026-01-15T00:00:00.000Z") }),
    makeItem({ id: "c", title: "Newest", status: "watched", watchedAt: new Date("2026-06-01T00:00:00.000Z") }),
    makeItem({ id: "d", title: "Middle", status: "watched", watchedAt: new Date("2026-03-10T00:00:00.000Z") }),
  ];

  // Default sort is added_date_desc; switch to watched_date_desc via URL.
  const host = await mountLibrary("/library?sort=watched_date_desc");
  const titles = Array.from(
    host.querySelectorAll(".media-tile__title")
  ).map((node): string => node.textContent ?? "");
  // Newest watched first, unwatched last.
  expect(titles).toEqual(["Newest", "Middle", "Oldest", "Never"]);

  // Reverse: oldest watched first, unwatched still last.
  const reversed = await mountLibrary("/library?sort=watched_date_asc");
  const reversedTitles = Array.from(
    reversed.querySelectorAll(".media-tile__title")
  ).map((node): string => node.textContent ?? "");
  expect(reversedTitles).toEqual(["Oldest", "Middle", "Newest", "Never"]);
});