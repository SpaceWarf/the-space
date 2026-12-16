// @vitest-environment jsdom
import { act, useContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import type { User } from "firebase/auth";
import { afterEach, beforeAll, afterAll, expect, test, vi } from "vitest";
import { SavedFiltersBar } from "../src/features/library/components/SavedFiltersBar";
import { SaveFiltersButton } from "../src/features/library/components/SaveFiltersButton";
import { DataProvider } from "../src/contexts/DataProvider";
import { DataContext, type DataContextProps } from "../src/contexts/DataContext";
import { useLibraryFilterState } from "../src/hooks/useLibraryFilterState";
import type { SavedFilter } from "../src/state/saved-filter";

vi.mock("../src/services/functions", (): object => ({
  getMediaData: vi.fn(async (): Promise<{ data: { seerr: { items: unknown[]; error: string | null } } }> => ({
    data: { seerr: { items: [], error: null } },
  })),
  getSonarrAvailability: vi.fn(async (): Promise<{ items: unknown[]; error: string | null }> => ({ items: [], error: null })),
}));
vi.mock("../src/services/firestore", (): object => {
  const savedFixtures: SavedFilter[] = [
    {
      id: "sf-1",
      userId: "user-1",
      name: "Action decade",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      deleted: false,
      filters: {
        searchQuery: "",
        mediaTypeFilter: "movie",
        lengthIntervals: [],
        downloadStatusFilter: "all",
        director: null,
        productionCompany: null,
        productionCountry: null,
        ratingFilter: "all",
        genreIds: [28],
        decade: 2010,
        year: null,
        sort: "title_asc",
        groupBy: "none",
      },
    },
  ];
  return { FirestoreService: {
    getUsers: vi.fn(async (): Promise<unknown[]> => []),
    backfillWatchedAt: vi.fn(async (): Promise<number> => 0),
    ...Object.fromEntries(["Items", "Lists", "Rankings", "FriendRequests", "Notifications", "ShareRequests", "SavedFilters"].map((name: string): [string, (id: string, callback: (items: unknown[]) => void) => () => void] =>
      [`subscribeTo${name}`, (_id: string, callback: (items: unknown[]) => void): (() => void) => {
        callback(name === "SavedFilters" ? savedFixtures : []);
        return (): void => {};
      }],
    )),
  } };
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
// jsdom does not implement window.scrollTo; useBodyScrollLock calls it on modal close
vi.stubGlobal("scrollTo", vi.fn());
// NameFormModal's open effect dispatches same-value setState calls (name/error
// bail-outs) from a scheduler task that runs after the test's act scope closes;
// React logs an act warning for them even though the updates are no-ops.
// Silence only that message so suite output stays clean.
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
let latest: DataContextProps;
const user: User = { uid: "user-1" } as User;

function Probe(): null {
  latest = useContext(DataContext);
  return null;
}

afterEach(async (): Promise<void> => {
  if (root) await act(async (): Promise<void> => root.unmount());
});

function makeSavedFilter(
  id: string,
  name: string,
  createdAt: string = "2026-01-01T00:00:00.000Z"
): SavedFilter {
  const created = new Date(createdAt);
  return {
    id,
    userId: "user-1",
    name,
    createdAt: created,
    updatedAt: created,
    deleted: false,
    filters: {
      searchQuery: "",
      mediaTypeFilter: "movie",
      lengthIntervals: ["60_90"],
      downloadStatusFilter: "all",
      director: null,
      productionCompany: null,
      productionCountry: null,
      ratingFilter: "all",
      genreIds: [28],
      decade: 2010,
      year: null,
      sort: "title_asc",
      groupBy: "none",
    },
  };
}

test("saved filters render as oldest-first chips, apply on click, and confirm before delete", async (): Promise<void> => {
  const onApply = vi.fn();
  const onDelete = vi.fn();
  const genreNamesById = new Map<number, string>([[28, "Action"]]);
  const host: HTMLDivElement = document.createElement("div");
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <SavedFiltersBar
        savedFilters={[
          // Intentionally out of chronological order: "Zorro" was saved first,
          // so oldest-first ordering places it leftmost regardless of name.
          makeSavedFilter("sf-2", "Zorro", "2026-01-01T00:00:00.000Z"),
          makeSavedFilter("sf-1", "Action decade", "2026-02-01T00:00:00.000Z"),
          makeSavedFilter("sf-3", "Middle", "2026-01-15T00:00:00.000Z"),
        ]}
        genreNamesById={genreNamesById}
        onApply={onApply}
        onDelete={onDelete}
      />
    );
  });
  const chips = host.querySelectorAll<HTMLDivElement>(".saved-filters-bar__chip");
  // Hover tooltip lists the snapshot's saved fields (multi-line native title)
  expect(chips[0]?.getAttribute("title")).toBe(
    ["Type: Movies", "Length: 1h - 1h30", "Genres: Action", "Decade: 2010s", "Sort: Title (A-Z)", "Grouping: None"].join("\n")
  );
  const applyButtons = host.querySelectorAll<HTMLButtonElement>(
    ".saved-filters-bar__chips .saved-filters-bar__chip-apply"
  );
  expect(applyButtons).toHaveLength(3);
  // Oldest creation time first, regardless of alphabetical name order
  expect(applyButtons[0]?.querySelector(".saved-filters-bar__chip-name")?.textContent).toBe("Zorro");
  expect(applyButtons[1]?.querySelector(".saved-filters-bar__chip-name")?.textContent).toBe("Middle");
  expect(applyButtons[2]?.querySelector(".saved-filters-bar__chip-name")?.textContent).toBe("Action decade");
  await act(async (): Promise<void> => { applyButtons[2]?.click(); });
  expect(onApply).toHaveBeenCalledTimes(1);
  expect(onApply).toHaveBeenCalledWith(makeSavedFilter("sf-1", "Action decade").filters);
  const deleteButtons = host.querySelectorAll<HTMLButtonElement>(
    ".saved-filters-bar__chips .saved-filters-bar__chip-delete"
  );
  // Clicking X opens the confirmation modal instead of deleting right away
  await act(async (): Promise<void> => { deleteButtons[0]?.click(); });
  expect(onDelete).not.toHaveBeenCalled();
  const modalTitle = host.querySelector(".base-modal__title");
  expect(modalTitle?.textContent).toBe("Delete Saved Filter");
  expect(host.querySelector(".confirm-modal__message")?.textContent).toContain("Zorro");

  // Cancel dismisses the modal without deleting
  const cancelButton = host.querySelector<HTMLButtonElement>(
    ".confirm-modal__button--secondary"
  );
  await act(async (): Promise<void> => { cancelButton?.click(); });
  expect(onDelete).not.toHaveBeenCalled();
  expect(host.querySelector(".base-modal")).toBeNull();

  // Confirming deletes the pending filter
  await act(async (): Promise<void> => { deleteButtons[0]?.click(); });
  const confirmButton = host.querySelector<HTMLButtonElement>(
    ".confirm-modal__button--danger"
  );
  await act(async (): Promise<void> => { confirmButton?.click(); });
  expect(onDelete).toHaveBeenCalledWith("sf-2");
});

test("chips that cannot fit the row collapse into a More dropdown", async (): Promise<void> => {
  // Stub layout metrics: the row is 280px wide, each chip 100px, the pill 80px.
  // With gap 0 (jsdom has no stylesheets): 2 chips (200) + pill (80) fit;
  // the third chip overflows into the More dropdown.
  const clientWidthDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientWidth"
  );
  const offsetWidthDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "offsetWidth"
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: HTMLElement): number {
      return this.classList.contains("saved-filters-bar__chips") ? 280 : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement): number {
      if (this.classList.contains("saved-filters-bar__chip")) {
        return 100;
      }
      if (this.classList.contains("saved-filters-bar__more")) {
        return 80;
      }
      return 0;
    },
  });

  try {
    const onApply = vi.fn();
    const host: HTMLDivElement = document.createElement("div");
    root = createRoot(host);
    await act(async (): Promise<void> => {
      root.render(
        <SavedFiltersBar
          savedFilters={[
            makeSavedFilter("sf-1", "Alpha"),
            makeSavedFilter("sf-2", "Beta"),
            makeSavedFilter("sf-3", "Gamma"),
          ]}
          onApply={onApply}
          onDelete={vi.fn()}
        />
      );
    });

    const visibleChips = host.querySelectorAll(
      ".saved-filters-bar__chips .saved-filters-bar__chip"
    );
    expect(visibleChips).toHaveLength(2);
    expect(
      visibleChips[0]?.querySelector(".saved-filters-bar__chip-name")?.textContent
    ).toBe("Alpha");
    expect(
      visibleChips[1]?.querySelector(".saved-filters-bar__chip-name")?.textContent
    ).toBe("Beta");

    const moreButton = host.querySelector<HTMLButtonElement>(
      ".saved-filters-bar__more-wrapper .saved-filters-bar__more"
    );
    expect(moreButton).not.toBeNull();
    expect(moreButton?.getAttribute("aria-label")).toBe("Show 1 more saved filter");

    // Opening the More pill reveals the overflowed chip; applying closes it
    await act(async (): Promise<void> => {
      moreButton?.click();
    });
    const menuChips = host.querySelectorAll(
      ".saved-filters-bar__more-menu .saved-filters-bar__chip"
    );
    expect(menuChips).toHaveLength(1);
    expect(
      menuChips[0]?.querySelector(".saved-filters-bar__chip-name")?.textContent
    ).toBe("Gamma");
    const menuApply = menuChips[0]?.querySelector<HTMLButtonElement>(
      ".saved-filters-bar__chip-apply"
    );
    await act(async (): Promise<void> => {
      menuApply?.click();
    });
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(
      host.querySelector(".saved-filters-bar__more-menu")
    ).toBeNull();
  } finally {
    // Restore the real layout getters for subsequent tests
    if (clientWidthDescriptor) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", clientWidthDescriptor);
    }
    if (offsetWidthDescriptor) {
      Object.defineProperty(HTMLElement.prototype, "offsetWidth", offsetWidthDescriptor);
    }
  }
});

test("the More menu holds only the chips that cannot fit, never the whole list", async (): Promise<void> => {
  // Regression guard for the flex feedback loop: the group/bar are now
  // flex-grow (window-driven width), so the row width never depends on how
  // many chips are visible. With 9 presets on a 280px row (100px chips,
  // 80px pill, gap 0) exactly 2 chips fit; the menu must hold the other 7 —
  // never all 9.
  const clientWidthDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientWidth"
  );
  const offsetWidthDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "offsetWidth"
  );
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: HTMLElement): number {
      return this.classList.contains("saved-filters-bar__chips") ? 280 : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement): number {
      if (this.classList.contains("saved-filters-bar__chip")) {
        return 100;
      }
      if (this.classList.contains("saved-filters-bar__more")) {
        return 80;
      }
      return 0;
    },
  });

  try {
    const host: HTMLDivElement = document.createElement("div");
    root = createRoot(host);
    const names = [
      "Alpha", "Beta", "Gamma", "Delta", "Epsilon",
      "Zeta", "Eta", "Theta", "Iota",
    ];
    await act(async (): Promise<void> => {
      root.render(
        <SavedFiltersBar
          savedFilters={names.map((name, index): SavedFilter =>
            makeSavedFilter(`sf-${index + 1}`, name)
          )}
          onApply={vi.fn()}
          onDelete={vi.fn()}
        />
      );
    });

    const visibleChips = host.querySelectorAll(
      ".saved-filters-bar__chips .saved-filters-bar__chip"
    );
    expect(visibleChips).toHaveLength(2);

    const moreButton = host.querySelector<HTMLButtonElement>(
      ".saved-filters-bar__more-wrapper .saved-filters-bar__more"
    );
    expect(moreButton?.getAttribute("aria-label")).toBe(
      "Show 7 more saved filters"
    );
    await act(async (): Promise<void> => {
      moreButton?.click();
    });
    const menuChips = host.querySelectorAll(
      ".saved-filters-bar__more-menu .saved-filters-bar__chip"
    );
    expect(menuChips).toHaveLength(7);
  } finally {
    if (clientWidthDescriptor) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", clientWidthDescriptor);
    }
    if (offsetWidthDescriptor) {
      Object.defineProperty(HTMLElement.prototype, "offsetWidth", offsetWidthDescriptor);
    }
  }
});

test("save button is always enabled and submits the typed name", async (): Promise<void> => {
  const onSave = vi.fn(async (): Promise<void> => {});
  const host: HTMLDivElement = document.createElement("div");
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <SaveFiltersButton onSave={onSave} />
    );
  });
  const saveButton = host.querySelector<HTMLButtonElement>(".save-filters-button");
  expect(saveButton?.disabled).toBe(false);
  await act(async (): Promise<void> => {
    saveButton?.click();
  });
  const input = host.querySelector<HTMLInputElement>("#saved-filter-name");
  expect(input).not.toBeNull();
  const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  setValue?.call(input, "  My filters  ");
  input?.dispatchEvent(new Event("input", { bubbles: true }));
  const form = host.querySelector<HTMLFormElement>("#save-saved-filter-form");
  await act(async (): Promise<void> => {
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    // Let the async submit handler's continuation (setName/onClose updates)
    // run while act is still open
    await Promise.resolve();
  });
  expect(onSave).toHaveBeenCalledWith("My filters");
});

test("bar renders nothing when there are no saved filters", async (): Promise<void> => {
  const host: HTMLDivElement = document.createElement("div");
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <SavedFiltersBar savedFilters={[]} onApply={vi.fn()} onDelete={vi.fn()} />
    );
  });
  expect(host.querySelector(".saved-filters-bar")).toBeNull();
});

test("saved filters stream from the subscription into the data context", async (): Promise<void> => {
  const host: HTMLDivElement = document.createElement("div");
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(<DataProvider firebaseUser={user}><Probe /></DataProvider>);
  });
  expect(latest.savedFilters).toHaveLength(1);
  expect(latest.savedFilters[0]?.name).toBe("Action decade");
  expect(latest.savedFiltersLoaded).toBe(true);
});

test("filter state hook captures sort and grouping, restores them on apply, and leaves them untouched for legacy presets", async (): Promise<void> => {
  let hookState: ReturnType<typeof useLibraryFilterState>;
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
  const host: HTMLDivElement = document.createElement("div");
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <MemoryRouter>
        <FilterProbe />
      </MemoryRouter>
    );
  });
  await act(async (): Promise<void> => {
    hookState.patch({ sort: "title_asc", groupBy: "none" });
  });
  expect(hookState.currentFilterSnapshot.sort).toBe("title_asc");
  expect(hookState.currentFilterSnapshot.groupBy).toBe("none");

  // Applying a snapshot with different sort/grouping updates the toolbar state
  await act(async (): Promise<void> => {
    hookState.applyFilterSnapshot({
      ...hookState.currentFilterSnapshot,
      sort: "rating_desc",
      groupBy: "status",
    });
  });
  expect(hookState.filters.sort).toBe("rating_desc");
  expect(hookState.filters.groupBy).toBe("status");

  // A legacy preset without sort/groupBy leaves the toolbar state untouched
  const legacy = { ...hookState.currentFilterSnapshot };
  delete legacy.sort;
  delete legacy.groupBy;
  await act(async (): Promise<void> => {
    hookState.applyFilterSnapshot(legacy);
  });
  expect(hookState.filters.sort).toBe("rating_desc");
  expect(hookState.filters.groupBy).toBe("status");
});