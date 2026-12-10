// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { AddToRankingModal } from "../src/components/add-to-ranking-modal";
import type { Item } from "../src/state/item";
import type { ListItemMetadata } from "../src/state/list";
import type { Ranking } from "../src/state/ranking";

vi.mock("../src/services/firestore", (): object => ({
  FirestoreService: {},
}));
vi.mock("../src/services/seerr", (): object => ({
  SeerrService: {},
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
// jsdom does not implement window.scrollTo; useBodyScrollLock calls it on modal close
vi.stubGlobal("scrollTo", vi.fn());

let root: Root;

afterEach(async (): Promise<void> => {
  if (root) await act(async (): Promise<void> => root.unmount());
});

function makeItem(overrides: Partial<Item> = {}): Item {
  return {
    id: "item-1",
    tmdbId: 550,
    userId: "user-1",
    status: "to_watch",
    title: "Fight Club",
    mediaType: "movie",
    posterPath: null,
    releaseDate: "1999-10-15",
    genres: [],
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  } as Item;
}

function makeMetadata(
  overrides: Partial<ListItemMetadata> = {}
): ListItemMetadata {
  return {
    tmdbId: 550,
    posterPath: null,
    title: "Fight Club",
    mediaType: "movie",
    releaseDate: "1999-10-15",
    genres: [],
    ...overrides,
  };
}

function makeRanking(overrides: Partial<Ranking> = {}): Ranking {
  return {
    id: "ranking-1",
    userId: "user-1",
    name: "Favorites",
    items: [],
    unrankedItems: [],
    pinned: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
    ...overrides,
  } as Ranking;
}

// The modal renders through a portal onto document.body; queries must target
// the body, not the host element the root was created on. Lookups are by
// ranking name so they do not depend on the modal's section ordering.
function modalOptionNames(): string[] {
  return Array.from(
    document.body.querySelectorAll(".add-to-ranking-modal__ranking-name")
  ).map((el): string => el.textContent ?? "");
}

function checkboxForRanking(name: string): HTMLInputElement | undefined {
  const options = Array.from(
    document.body.querySelectorAll<HTMLLabelElement>(
      ".add-to-ranking-modal__ranking-option"
    )
  );
  const option = options.find(
    (el) =>
      el.querySelector(".add-to-ranking-modal__ranking-name")?.textContent ===
      name
  );
  return option?.querySelector<HTMLInputElement>("input[type=checkbox]");
}

function modalSaveButton(): HTMLButtonElement | null {
  return document.body.querySelector<HTMLButtonElement>(
    ".add-to-ranking-modal__add"
  );
}

// The save handler is async (await per ranking write); flush its microtask
// continuations so state updates land inside the surrounding act scope.
async function flush(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
  }
}

test("save adds the item to newly checked rankings and removes it from de-checked ones", async (): Promise<void> => {
  const onAddToRanking = vi.fn(async (): Promise<void> => {});
  const onRemoveFromRanking = vi.fn(async (): Promise<void> => {});
  const item = makeItem();
  const rankings = [
    makeRanking({ id: "ranking-empty", name: "Empty" }),
    makeRanking({
      id: "ranking-in-unranked",
      name: "Has Unranked",
      unrankedItems: [makeMetadata()],
    }),
    makeRanking({
      id: "ranking-in-ranked",
      name: "Has Ranked",
      items: [makeMetadata()],
    }),
  ];

  const host: HTMLDivElement = document.createElement("div");
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddToRankingModal
        isOpen={true}
        onClose={vi.fn()}
        item={item}
        rankings={rankings}
        onAddToRanking={onAddToRanking}
        onRemoveFromRanking={onRemoveFromRanking}
      />
    );
  });

  // Rankings that already contain the item (in items or unrankedItems) render
  // checked; the empty one renders unchecked.
  expect(checkboxForRanking("Empty")?.checked).toBe(false);
  expect(checkboxForRanking("Has Unranked")?.checked).toBe(true);
  expect(checkboxForRanking("Has Ranked")?.checked).toBe(true);

  // De-check the ranking that holds the item in unrankedItems, check the empty
  // one, then save.
  await act(async (): Promise<void> => {
    checkboxForRanking("Has Unranked")?.click();
  });
  await act(async (): Promise<void> => {
    checkboxForRanking("Empty")?.click();
  });

  const saveButton = modalSaveButton();
  expect(saveButton?.disabled).toBe(false);
  await act(async (): Promise<void> => {
    saveButton?.click();
    await flush();
  });

  expect(onAddToRanking).toHaveBeenCalledTimes(1);
  expect(onAddToRanking).toHaveBeenCalledWith("ranking-empty", "item-1");
  expect(onRemoveFromRanking).toHaveBeenCalledTimes(1);
  expect(onRemoveFromRanking).toHaveBeenCalledWith(
    "ranking-in-unranked",
    "item-1"
  );
});

test("the save button stays disabled until the selection differs from actual membership", async (): Promise<void> => {
  const onAddToRanking = vi.fn(async (): Promise<void> => {});
  const onRemoveFromRanking = vi.fn(async (): Promise<void> => {});
  const item = makeItem();
  const rankings = [
    makeRanking({ id: "ranking-a", name: "A", items: [makeMetadata()] }),
  ];

  const host: HTMLDivElement = document.createElement("div");
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddToRankingModal
        isOpen={true}
        onClose={vi.fn()}
        item={item}
        rankings={rankings}
        onAddToRanking={onAddToRanking}
        onRemoveFromRanking={onRemoveFromRanking}
      />
    );
  });

  // Nothing toggled yet: the only ranking is checked because it holds the item,
  // so there are no pending changes.
  expect(modalSaveButton()?.disabled).toBe(true);

  // Toggling the checked ranking off creates a pending removal.
  await act(async (): Promise<void> => {
    checkboxForRanking("A")?.click();
  });
  expect(modalSaveButton()?.disabled).toBe(false);
});

test("search filters rankings by name and preserves selection across clearing", async (): Promise<void> => {
  const onAddToRanking = vi.fn(async (): Promise<void> => {});
  const item = makeItem();
  const rankings = [
    makeRanking({ id: "ranking-movies", name: "Movies" }),
    makeRanking({ id: "ranking-shows", name: "Shows" }),
  ];

  const host: HTMLDivElement = document.createElement("div");
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddToRankingModal
        isOpen={true}
        onClose={vi.fn()}
        item={item}
        rankings={rankings}
        onAddToRanking={onAddToRanking}
        onRemoveFromRanking={undefined}
      />
    );
  });

  const searchInput = document.body.querySelector<HTMLInputElement>(
    ".add-to-ranking-modal__search-input"
  );
  expect(searchInput).not.toBeNull();
  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  await act(async (): Promise<void> => {
    setValue?.call(searchInput, "shows");
    searchInput?.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
  });
  expect(modalOptionNames()).toEqual(["Shows"]);

  // Check the filtered-in ranking, then clear the search: the selection must
  // survive and the hidden ranking reappears unchecked.
  await act(async (): Promise<void> => {
    checkboxForRanking("Shows")?.click();
  });
  await act(async (): Promise<void> => {
    setValue?.call(searchInput, "");
    searchInput?.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
  });

  expect(modalOptionNames()).toHaveLength(2);
  expect(checkboxForRanking("Movies")?.checked).toBe(false);
  expect(checkboxForRanking("Shows")?.checked).toBe(true);

  await act(async (): Promise<void> => {
    modalSaveButton()?.click();
    await flush();
  });
  expect(onAddToRanking).toHaveBeenCalledTimes(1);
  expect(onAddToRanking).toHaveBeenCalledWith("ranking-shows", "item-1");
});
