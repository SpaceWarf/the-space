// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import type { User } from "firebase/auth";
import { afterEach, beforeAll, afterAll, beforeEach, expect, test, vi } from "vitest";
import { DataProvider } from "../src/contexts/DataProvider";
import { DiscoverFeedTab } from "../src/features/discover/components/DiscoverFeedTab";
import { Discover } from "../src/pages/discover/discover";
import { matchesDiscoverFilters } from "../src/features/discover/utils/clientFilter";
import { MOVIE_SORT_OPTIONS } from "../src/features/discover/constants";
import { TmdbService } from "../src/services/tmdb";
import type { Item } from "../src/state/item";
import type {
  DiscoverFilters as DiscoverFiltersState,
} from "../src/state/discover";
import type {
  TmdbDiscoverMovieResult,
  TmdbDiscoverResponse,
  TmdbGenre,
} from "../src/state/tmdb";

// Mutable fixtures the mocked services read from, so each test can control what
// the snapshot listeners and TMDB calls deliver. vi.hoisted keeps them available
// to the hoisted vi.mock factory.
const mocks = vi.hoisted(() => ({
  items: [] as Item[],
}));

vi.mock("../src/services/functions", (): object => ({
  getMediaData: vi.fn(async (): Promise<{ data: { seerr: { items: unknown[]; error: string | null } } }> => ({
    data: { seerr: { items: [], error: null } },
  })),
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

vi.mock("../src/services/tmdb", (): object => ({
  TmdbService: {
    discoverMovies: vi.fn(async (): Promise<TmdbDiscoverResponse> => ({
      page: 1,
      results: [],
      total_pages: 1,
      total_results: 0,
    })),
    discoverTv: vi.fn(async (): Promise<TmdbDiscoverResponse> => ({
      page: 1,
      results: [],
      total_pages: 1,
      total_results: 0,
    })),
    getMovieGenres: vi.fn(async (): Promise<TmdbGenre[]> => []),
    getTvGenres: vi.fn(async (): Promise<TmdbGenre[]> => []),
    searchPeople: vi.fn(async (): Promise<unknown[]> => []),
    getImageUrl: vi.fn((posterPath: string | null): string => posterPath ?? ""),
  },
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
vi.stubGlobal("scrollTo", vi.fn());

// useInfiniteScroll constructs an IntersectionObserver, which jsdom does not
// implement. The stub never reports intersection, so infinite scroll stays
// inert and tests observe the rendered sentinel directly.
class StubIntersectionObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverResult[] {
    return [];
  }
}
vi.stubGlobal("IntersectionObserver", StubIntersectionObserver);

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

/** The current location search string, captured during render. */
let currentSearch: string;
/** The router navigate function captured from the probe. */
let navigate: (to: string | number) => void;

function NavProbe(): null {
  currentSearch = useLocation().search;
  navigate = useNavigate();
  return null;
}

beforeEach(() => {
  localStorage.clear();
  mocks.items = [];
  currentSearch = "";
  navigate = () => {
    throw new Error("navigate was not captured");
  };
  vi.mocked(TmdbService.discoverMovies).mockImplementation(
    async (): Promise<TmdbDiscoverResponse> => ({
      page: 1,
      results: [],
      total_pages: 1,
      total_results: 0,
    })
  );
  vi.mocked(TmdbService.discoverTv).mockImplementation(
    async (): Promise<TmdbDiscoverResponse> => ({
      page: 1,
      results: [],
      total_pages: 1,
      total_results: 0,
    })
  );
});

afterEach(async (): Promise<void> => {
  if (root) await act(async (): Promise<void> => root.unmount());
  mocks.items = [];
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
    status: "to_watch",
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
 * Builds a TMDB discover result fixture with sensible defaults.
 * @param overrides - Fields to override on the fixture
 * @returns The fixture result
 */
function makeResult(overrides: Partial<TmdbDiscoverMovieResult> & Pick<TmdbDiscoverMovieResult, "id" | "title">): TmdbDiscoverMovieResult {
  return {
    original_title: overrides.title,
    overview: "",
    poster_path: null,
    backdrop_path: null,
    release_date: "1999-01-01",
    vote_average: 8,
    vote_count: 1000,
    popularity: 50,
    genre_ids: [],
    original_language: "en",
    adult: false,
    video: false,
    ...overrides,
  };
}

/**
 * Mounts a component inside DataProvider + MemoryRouter at the given entries.
 * @param element - The component to render
 * @param initialEntries - The router history entries (last one is current)
 * @param withProbe - Whether to render the navigation probe
 * @returns The mounted render host
 */
async function renderApp(
  element: React.ReactElement,
  initialEntries: string[] = ["/discover"],
  withProbe = true
): Promise<HTMLDivElement> {
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(
      <MemoryRouter initialEntries={initialEntries}>
        {withProbe ? <NavProbe /> : null}
        <DataProvider firebaseUser={user}>{element}</DataProvider>
      </MemoryRouter>
    );
  });
  return host;
}

test("URL filter params drive the Movies feed query", async (): Promise<void> => {
  await renderApp(<Discover />, ["/discover?genres=28&decade=1990&year=1994"]);

  const calls = vi.mocked(TmdbService.discoverMovies).mock.calls;
  expect(calls.length).toBeGreaterThan(0);
  const filters: DiscoverFiltersState = calls[0]?.[0];
  expect(filters.genreIds).toEqual([28]);
  expect(filters.decade).toBe(1990);
  expect(filters.year).toBe(1994);
});

test("URL tab param selects the TV feed and carries its filters", async (): Promise<void> => {
  await renderApp(<Discover />, ["/discover?tab=tv&genres=10765"]);

  const calls = vi.mocked(TmdbService.discoverTv).mock.calls;
  expect(calls.length).toBeGreaterThan(0);
  const filters: DiscoverFiltersState = calls[0]?.[0];
  expect(filters.genreIds).toEqual([10765]);
});

test("filter changes reach the URL and Back restores the previous view", async (): Promise<void> => {
  // Two history entries: the writer replaces the current one when a filter
  // changes, and Back returns to the previous entry.
  const host = await renderApp(<Discover />, ["/discover", "/discover"]);
  expect(currentSearch).toBe("");

  // Selecting the 1990s decade writes the filter to the URL.
  const decadeButton = host.querySelector<HTMLButtonElement>(
    'button[aria-label="Decade filter"]'
  );
  expect(decadeButton).not.toBeNull();
  act(() => {
    decadeButton?.click();
  });
  const option = [...host.querySelectorAll("button")].find(
    (candidate) => candidate.textContent?.trim() === "1990s"
  );
  expect(option).toBeDefined();
  act(() => {
    option?.click();
  });
  expect(currentSearch).toContain("decade=1990");

  // Back navigation restores the previous (unfiltered) view: the URL-driven
  // sync effect resets the filter state, not just the URL.
  await act(async (): Promise<void> => {
    navigate(-1);
  });
  expect(currentSearch).toBe("");
  expect(
    host.querySelector<HTMLButtonElement>('button[aria-label="Decade filter"]')
      ?.textContent
  ).not.toContain("1990s");
});

test("client-side genre filtering OR-combines, matching the Library", (): void => {
  const result = makeResult({ id: 1, title: "Both genres", });
  result.genre_ids = [28, 12];
  const filters: DiscoverFiltersState = {
    genreIds: [28, 35],
    decade: null,
    year: null,
    ratingFilter: "all",
    lengthIntervals: [],
    originalLanguage: null,
    cast: [],
    sortBy: "popularity",
  };
  // The result has one of the selected genres: OR-combining keeps it (the
  // Library's client-side genre filter behaves the same way).
  expect(matchesDiscoverFilters(result, filters)).toBe(true);

  const otherResult = makeResult({ id: 2, title: "Neither genre" });
  otherResult.genre_ids = [16];
  expect(matchesDiscoverFilters(otherResult, filters)).toBe(false);
});

test("a feed whose every title is in the library says so and keeps the sentinel", async (): Promise<void> => {
  mocks.items = [
    makeItem({ id: "item-1", tmdbId: 101, mediaType: "movie" }),
    makeItem({ id: "item-2", tmdbId: 102, mediaType: "movie" }),
  ];
  vi.mocked(TmdbService.discoverMovies).mockImplementation(
    async (): Promise<TmdbDiscoverResponse> => ({
      page: 1,
      results: [
        makeResult({ id: 101, title: "Owned One" }),
        makeResult({ id: 102, title: "Owned Two" }),
      ],
      total_pages: 2,
      total_results: 40,
    })
  );

  const host = await renderApp(
    <DiscoverFeedTab
      mediaType="movie"
      filters={{
        genreIds: [],
        decade: null,
        year: null,
        ratingFilter: "all",
        lengthIntervals: [],
        originalLanguage: null,
        cast: [],
        sortBy: "popularity",
      }}
      onFiltersChange={() => {}}
      sortOptions={MOVIE_SORT_OPTIONS}
      showLength={true}
      showSearch={true}
      showLanguage={true}
    />,
    ["/discover"],
    false
  );

  // The honest empty state for "everything is already owned"...
  expect(host.querySelector(".empty-state__title")?.textContent).toBe(
    "You already own everything matching these filters"
  );
  // ...and the sentinel stays mounted (driven by hasMore, not the filtered
  // view), so the feed can still load more pages.
  expect(host.querySelector(".discover__sentinel")).not.toBeNull();
});

test("a genuinely empty feed says so and shows no sentinel", async (): Promise<void> => {
  const host = await renderApp(
    <DiscoverFeedTab
      mediaType="movie"
      filters={{
        genreIds: [],
        decade: null,
        year: null,
        ratingFilter: "all",
        lengthIntervals: [],
        originalLanguage: null,
        cast: [],
        sortBy: "popularity",
      }}
      onFiltersChange={() => {}}
      sortOptions={MOVIE_SORT_OPTIONS}
      showLength={true}
      showSearch={true}
      showLanguage={true}
    />,
    ["/discover"],
    false
  );

  expect(host.querySelector(".empty-state__title")?.textContent).toBe(
    "No results found"
  );
  expect(host.querySelector(".discover__sentinel")).toBeNull();
});

test("a normal feed renders results and the sentinel", async (): Promise<void> => {
  vi.mocked(TmdbService.discoverMovies).mockImplementation(
    async (): Promise<TmdbDiscoverResponse> => ({
      page: 1,
      results: [
        makeResult({ id: 201, title: "Fresh One" }),
        makeResult({ id: 202, title: "Fresh Two" }),
      ],
      total_pages: 2,
      total_results: 40,
    })
  );

  const host = await renderApp(
    <DiscoverFeedTab
      mediaType="movie"
      filters={{
        genreIds: [],
        decade: null,
        year: null,
        ratingFilter: "all",
        lengthIntervals: [],
        originalLanguage: null,
        cast: [],
        sortBy: "popularity",
      }}
      onFiltersChange={() => {}}
      sortOptions={MOVIE_SORT_OPTIONS}
      showLength={true}
      showSearch={true}
      showLanguage={true}
    />,
    ["/discover"],
    false
  );

  expect(host.querySelector(".empty-state__title")).toBeNull();
  expect(host.querySelectorAll(".discover-results__card").length).toBe(2);
  expect(host.querySelector(".discover__sentinel")).not.toBeNull();
});