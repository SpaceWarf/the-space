// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { AddItemToListModal } from "../src/features/lists/components/AddItemToListModal";
import { AddItemToRankingModal } from "../src/features/rankings/components/AddItemToRankingModal";
import { AuthContext } from "../src/contexts/AuthContext";
import type { User } from "firebase/auth";
import type { List } from "../src/state/list";
import type { Ranking } from "../src/state/ranking";
import type {
  TmdbEnrichedItem,
  TmdbMultiSearchResult,
} from "../src/state/tmdb";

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
  FirestoreService: {
    getList: vi.fn(),
    updateList: vi.fn(),
    createItem: vi.fn(),
    syncCollectionToRankings: vi.fn(),
    getRanking: vi.fn(),
    updateRanking: vi.fn(),
  },
}));

vi.mock("../src/services/seerr", (): object => ({
  SeerrService: {},
}));

vi.mock("../src/features/library", (): object => ({
  useLibraryItems: (): { items: []; refreshItems: ReturnType<typeof vi.fn> } => ({
    items: [],
    refreshItems: vi.fn(),
  }),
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

const testUser = { uid: "user-1" } as User;

async function renderWithAuth(element: React.ReactElement): Promise<void> {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <AuthContext.Provider
        value={{
          user: testUser,
          loading: false,
          login: vi.fn(),
          logout: vi.fn(),
          updatePassword: vi.fn(),
        }}
      >
        {element}
      </AuthContext.Provider>
    );
    await flush();
  });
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

function makeEnriched(overrides: Partial<TmdbEnrichedItem> = {}): TmdbEnrichedItem {
  return {
    tmdbId: 123,
    title: "Test Movie",
    mediaType: "movie",
    posterPath: "/test.jpg",
    backdropPath: null,
    overview: "An overview.",
    releaseDate: "2024-01-01",
    voteAverage: 8,
    voteCount: 100,
    popularity: 50,
    genres: [],
    originalLanguage: "en",
    originalTitle: "Test Movie",
    status: "released",
    tagline: "",
    homepage: "",
    ...overrides,
  };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    await Promise.resolve();
  }
}

async function typeSearch(query: string): Promise<void> {
  const searchInput = document.body.querySelector<HTMLInputElement>(
    ".add-item-modal__search-input"
  );
  expect(searchInput).not.toBeNull();
  const setValue = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;
  await act(async (): Promise<void> => {
    setValue?.call(searchInput, query);
    searchInput?.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    // Wait for debounce
    await new Promise((resolve) => setTimeout(resolve, 600));
    await flush();
  });
}

async function clickFirstTile(): Promise<void> {
  const tile = document.body.querySelector<HTMLElement>(".media-tile");
  expect(tile).not.toBeNull();
  await act(async (): Promise<void> => {
    tile?.click();
    await flush();
  });
}

function makeList(): List {
  return {
    id: "list-1",
    userId: "user-1",
    name: "Favourites",
    items: [],
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
  };
}

function makeRanking(): Ranking {
  return {
    id: "ranking-1",
    userId: "user-1",
    name: "Top Picks",
    items: [],
    unrankedItems: [],
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    deleted: false,
  };
}

test("collection modal shows the shared browse UI (trending tiles)", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([
    makeSearchResult({ id: 1, title: "Trending Movie" }),
    makeSearchResult({ id: 2, title: "Trending Show", media_type: "tv" }),
  ]);

  await renderWithAuth(
    <AddItemToListModal
      isOpen={true}
      onClose={vi.fn()}
      list={makeList()}
      onItemAdded={vi.fn()}
    />
  );
  await act(async (): Promise<void> => {
    await flush();
  });

  expect(document.body.querySelectorAll(".media-tile").length).toBe(2);
  expect(
    document.body.querySelectorAll(".add-item-modal__filter-chip").length
  ).toBe(3);
});

test("collection add flow creates library item, updates list, and syncs rankings", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  const { FirestoreService } = await import("../src/services/firestore");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([]);
  vi.mocked(TmdbService.search).mockResolvedValue({
    page: 1,
    results: [makeSearchResult()],
    total_pages: 1,
    total_results: 1,
  });
  vi.mocked(TmdbService.enrichItem).mockResolvedValue(makeEnriched());
  vi.mocked(TmdbService.getMovieDetails).mockResolvedValue({} as never);
  vi.mocked(TmdbService.getCredits).mockResolvedValue({ cast: [] } as never);
  vi.mocked(FirestoreService.getList).mockResolvedValue(makeList());

  const onItemAdded = vi.fn().mockResolvedValue(undefined);
  await renderWithAuth(
    <AddItemToListModal
      isOpen={true}
      onClose={vi.fn()}
      list={makeList()}
      onItemAdded={onItemAdded}
    />
  );
  await act(async (): Promise<void> => {
    await flush();
  });

  await typeSearch("test");
  await clickFirstTile();

  // The add button uses the shared label "Add to Collection"
  const addButton = document.body.querySelector<HTMLButtonElement>(
    ".add-item-modal__add"
  );
  expect(addButton).not.toBeNull();
  expect(addButton?.textContent).toContain("Add to Collection");
  expect(addButton?.disabled).toBe(false);

  await act(async (): Promise<void> => {
    addButton?.click();
    await flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flush();
  });

  expect(FirestoreService.createItem).toHaveBeenCalledTimes(1);
  expect(FirestoreService.updateList).toHaveBeenCalledTimes(1);
  expect(FirestoreService.syncCollectionToRankings).toHaveBeenCalledTimes(1);
  expect(onItemAdded).toHaveBeenCalledTimes(1);
});

test("ranking add flow adds the movie to unranked items", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  const { FirestoreService } = await import("../src/services/firestore");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([]);
  vi.mocked(TmdbService.search).mockResolvedValue({
    page: 1,
    results: [makeSearchResult()],
    total_pages: 1,
    total_results: 1,
  });
  vi.mocked(TmdbService.enrichItem).mockResolvedValue(makeEnriched());
  vi.mocked(TmdbService.getMovieDetails).mockResolvedValue({} as never);
  vi.mocked(TmdbService.getCredits).mockResolvedValue({ cast: [] } as never);
  vi.mocked(FirestoreService.getRanking).mockResolvedValue(makeRanking());

  await renderWithAuth(
    <AddItemToRankingModal
      isOpen={true}
      onClose={vi.fn()}
      ranking={makeRanking()}
      onItemAdded={vi.fn()}
    />
  );
  await act(async (): Promise<void> => {
    await flush();
  });

  await typeSearch("test");
  await clickFirstTile();

  const addButton = document.body.querySelector<HTMLButtonElement>(
    ".add-item-modal__add"
  );
  expect(addButton).not.toBeNull();
  expect(addButton?.textContent).toContain("Add to Ranking");

  await act(async (): Promise<void> => {
    addButton?.click();
    await flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flush();
  });

  expect(FirestoreService.createItem).toHaveBeenCalledTimes(1);
  expect(FirestoreService.updateRanking).toHaveBeenCalledTimes(1);
  const updateCall = vi.mocked(FirestoreService.updateRanking).mock.calls[0];
  expect(updateCall[0]).toBe("ranking-1");
  const patch = updateCall[1] as { unrankedItems?: Array<{ tmdbId: number }> };
  expect(patch.unrankedItems?.map((entry) => entry.tmdbId)).toEqual([123]);
});

test("collection modal disables add when the movie is already in the collection", async (): Promise<void> => {
  const { TmdbService } = await import("../src/services/tmdb");
  vi.mocked(TmdbService.getTrending).mockResolvedValue([]);
  vi.mocked(TmdbService.search).mockResolvedValue({
    page: 1,
    results: [makeSearchResult()],
    total_pages: 1,
    total_results: 1,
  });
  vi.mocked(TmdbService.enrichItem).mockResolvedValue(makeEnriched());
  vi.mocked(TmdbService.getMovieDetails).mockResolvedValue({} as never);
  vi.mocked(TmdbService.getCredits).mockResolvedValue({ cast: [] } as never);

  const list = makeList();
  list.items = [
    {
      tmdbId: 123,
      posterPath: null,
      title: "Test Movie",
      mediaType: "movie",
      releaseDate: "2024-01-01",
    },
  ];

  await renderWithAuth(
    <AddItemToListModal
      isOpen={true}
      onClose={vi.fn()}
      list={list}
      onItemAdded={vi.fn()}
    />
  );
  await act(async (): Promise<void> => {
    await flush();
  });

  await typeSearch("test");
  // The duplicate tile is badged by the shared UI
  expect(
    document.body.querySelectorAll(".add-item-modal__result-tile--in-library")
      .length
  ).toBe(1);
  await clickFirstTile();

  const addButton = document.body.querySelector<HTMLButtonElement>(
    ".add-item-modal__add"
  );
  expect(addButton?.disabled).toBe(true);
  expect(document.body.querySelector(".add-item-modal__success")?.textContent).toContain(
    "already in your collection"
  );
});
