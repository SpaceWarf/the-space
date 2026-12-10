// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { AddItemModal } from "../src/features/library/components/AddItemModal/AddItemModal";
import type { Item } from "../src/state/item";
import type { TmdbMultiSearchResult } from "../src/state/tmdb";

vi.mock("../src/services/tmdb", (): object => ({
  TmdbService: {
    search: vi.fn(),
    getTrending: vi.fn(),
    enrichItem: vi.fn(),
    getMovieDetails: vi.fn(),
    getTvDetails: vi.fn(),
    getTvSeasons: vi.fn(),
    getCredits: vi.fn(),
    getImageUrl: (path: string | null): string =>
      path ? `https://image.tmdb.org/t/p/w500${path}` : "",
    getTmdbUrl: (id: number, type: string): string =>
      `https://www.themoviedb.org/${type}/${id}`,
  },
}));

vi.mock("../src/services/firestore", (): object => ({
  FirestoreService: {},
}));

vi.mock("../src/services/seerr", (): object => ({
  SeerrService: {},
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
vi.stubGlobal("scrollTo", vi.fn());

let root: Root;
let host: HTMLDivElement | null = null;

afterEach(async (): Promise<void> => {
  if (root) await act(async (): Promise<void> => root.unmount());
  if (host) {
    host.remove();
    host = null;
  }
  root = undefined as unknown as Root;
  vi.clearAllMocks();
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

function makeSearchResult(
  overrides: Partial<TmdbMultiSearchResult> = {}
): TmdbMultiSearchResult {
  return {
    id: 123,
    media_type: "movie",
    title: "Test Movie",
    poster_path: "/test.jpg",
    release_date: "2024-01-01",
    ...overrides,
  };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
}

test("trending items load when modal opens and search is empty", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  const trendingResults = [
    makeSearchResult({ id: 1, title: "Trending Movie 1" }),
    makeSearchResult({ id: 2, title: "Trending Movie 2", media_type: "tv" }),
  ];
  vi.mocked(TmdbService.getTrending).mockResolvedValue(trendingResults);

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddItemModal
        isOpen={true}
        onClose={vi.fn()}
        onAddItem={vi.fn()}
        existingItems={[]}
      />
    );
    await flush();
  });

  // MediaTile renders with .media-tile class
  const trendingItems = document.body.querySelectorAll(".media-tile");
  expect(trendingItems.length).toBe(2);
});

test("search results badge items already in library", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([]);
  vi.mocked(TmdbService.search).mockResolvedValue({
    page: 1,
    results: [
      makeSearchResult({ id: 550, title: "Fight Club" }),
      makeSearchResult({ id: 999, title: "New Movie" }),
    ],
    total_pages: 1,
    total_results: 2,
  });

  const existingItems = [makeItem({ tmdbId: 550 })];

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddItemModal
        isOpen={true}
        onClose={vi.fn()}
        onAddItem={vi.fn()}
        existingItems={existingItems}
      />
    );
    await flush();
  });

  const searchInput = document.body.querySelector<HTMLInputElement>(
    ".add-item-modal__search-input"
  );
  expect(searchInput).not.toBeNull();

  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  await act(async (): Promise<void> => {
    setValue?.call(searchInput, "test");
    searchInput?.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    // Wait for debounce
    await new Promise((resolve) => setTimeout(resolve, 600));
    await flush();
  });

  // MediaTile renders with .media-tile class; in-library ones get the modifier class
  const allTiles = document.body.querySelectorAll(".media-tile");
  expect(allTiles.length).toBe(2);
  const inLibraryTiles = document.body.querySelectorAll(
    ".add-item-modal__result-tile--in-library"
  );
  expect(inLibraryTiles.length).toBe(1);
});

test("media type filter chips filter search results", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([]);
  vi.mocked(TmdbService.search).mockResolvedValue({
    page: 1,
    results: [
      makeSearchResult({ id: 1, media_type: "movie", title: "Movie 1" }),
      makeSearchResult({ id: 2, media_type: "tv", title: "TV Show 1" }),
      makeSearchResult({ id: 3, media_type: "movie", title: "Movie 2" }),
    ],
    total_pages: 1,
    total_results: 3,
  });

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddItemModal
        isOpen={true}
        onClose={vi.fn()}
        onAddItem={vi.fn()}
        existingItems={[]}
      />
    );
    await flush();
  });

  const searchInput = document.body.querySelector<HTMLInputElement>(
    ".add-item-modal__search-input"
  );
  expect(searchInput).not.toBeNull();

  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  await act(async (): Promise<void> => {
    setValue?.call(searchInput, "test");
    searchInput?.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    await new Promise((resolve) => setTimeout(resolve, 600));
    await flush();
  });

  // MediaTile renders with .media-tile class
  const allTiles = document.body.querySelectorAll(".media-tile");
  expect(allTiles.length).toBe(3);

  // Click the "Movies" filter chip
  const movieChip = Array.from(
    document.body.querySelectorAll<HTMLButtonElement>(".add-item-modal__filter-chip")
  ).find((btn) => btn.textContent?.trim() === "Movies");
  expect(movieChip).not.toBeUndefined();

  await act(async (): Promise<void> => {
    movieChip?.click();
    await flush();
  });

  const filteredTiles = document.body.querySelectorAll(".media-tile");
  expect(filteredTiles.length).toBe(2);
});

test("poster placeholder renders when poster_path is null", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([]);
  vi.mocked(TmdbService.search).mockResolvedValue({
    page: 1,
    results: [
      makeSearchResult({ id: 1, poster_path: null, title: "No Poster Movie" }),
    ],
    total_pages: 1,
    total_results: 1,
  });

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddItemModal
        isOpen={true}
        onClose={vi.fn()}
        onAddItem={vi.fn()}
        existingItems={[]}
      />
    );
    await flush();
  });

  const searchInput = document.body.querySelector<HTMLInputElement>(
    ".add-item-modal__search-input"
  );
  expect(searchInput).not.toBeNull();

  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  await act(async (): Promise<void> => {
    setValue?.call(searchInput, "test");
    searchInput?.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    await new Promise((resolve) => setTimeout(resolve, 600));
    await flush();
  });

  // MediaTile renders a placeholder when poster_path is null
  const placeholder = document.body.querySelector(
    ".media-tile__placeholder--missing"
  );
  expect(placeholder).not.toBeNull();
});

test("empty state renders when search returns no results", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([]);
  vi.mocked(TmdbService.search).mockResolvedValue({
    page: 1,
    results: [],
    total_pages: 0,
    total_results: 0,
  });

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddItemModal
        isOpen={true}
        onClose={vi.fn()}
        onAddItem={vi.fn()}
        existingItems={[]}
      />
    );
    await flush();
  });

  const searchInput = document.body.querySelector<HTMLInputElement>(
    ".add-item-modal__search-input"
  );
  expect(searchInput).not.toBeNull();

  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  await act(async (): Promise<void> => {
    setValue?.call(searchInput, "xyzzy no such thing");
    searchInput?.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    await new Promise((resolve) => setTimeout(resolve, 600));
    await flush();
  });

  const emptyState = document.body.querySelector(".add-item-modal__empty");
  expect(emptyState).not.toBeNull();
  expect(emptyState?.textContent).toContain("No results found");
});

test("load more button appends results and dedupes", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([]);

  let callCount = 0;
  vi.mocked(TmdbService.search).mockImplementation(async (): Promise<{
    page: number;
    results: TmdbMultiSearchResult[];
    total_pages: number;
    total_results: number;
  }> => {
    callCount += 1;
    if (callCount === 1) {
      return {
        page: 1,
        results: [makeSearchResult({ id: 1, title: "Movie 1" })],
        total_pages: 2,
        total_results: 2,
      };
    }
    return {
      page: 2,
      results: [
        makeSearchResult({ id: 1, title: "Movie 1" }), // duplicate
        makeSearchResult({ id: 2, title: "Movie 2" }),
      ],
      total_pages: 2,
      total_results: 2,
    };
  });

  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AddItemModal
        isOpen={true}
        onClose={vi.fn()}
        onAddItem={vi.fn()}
        existingItems={[]}
      />
    );
    await flush();
  });

  const searchInput = document.body.querySelector<HTMLInputElement>(
    ".add-item-modal__search-input"
  );
  expect(searchInput).not.toBeNull();

  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  await act(async (): Promise<void> => {
    setValue?.call(searchInput, "test");
    searchInput?.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    await new Promise((resolve) => setTimeout(resolve, 600));
    await flush();
  });

  // MediaTile renders with .media-tile class
  const initialTiles = document.body.querySelectorAll(".media-tile");
  expect(initialTiles.length).toBe(1);

  const loadMoreButton = document.body.querySelector<HTMLButtonElement>(
    ".add-item-modal__load-more"
  );
  expect(loadMoreButton).not.toBeNull();

  await act(async (): Promise<void> => {
    loadMoreButton?.click();
    await flush();
  });

  const afterLoadMore = document.body.querySelectorAll(".media-tile");
  expect(afterLoadMore.length).toBe(2);
});