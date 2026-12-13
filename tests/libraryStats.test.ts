import { describe, expect, test } from "vitest";
import type { Item } from "../src/state/item";
import {
  computeDailySeries,
  computeDayOfWeekCounts,
  computeHeatmapCells,
  computeMonthlySeries,
  computeOverviewStats,
  computeRuntimeStats,
  computeStreaks,
  computeTopBy,
  computeTopGenres,
  computeTopRated,
  dedupeWatchedItems,
  decadeKeyOf,
  formatHours,
  formatMinutes,
  parseStatsChartParam,
  parseStatsRangeParam,
} from "../src/features/profile/hooks/useLibraryStats";
import {
  formatWatchedParam,
  parseWatchedParam,
} from "../src/components/filters";

/**
 * Builds a minimal library item with sensible defaults, overridden per test.
 */
function makeItem(overrides: Partial<Item> & Pick<Item, "id">): Item {
  return {
    tmdbId: 1,
    userId: "user-1",
    status: "watched",
    mediaType: "movie",
    title: "Test Item",
    createdAt: new Date("2026-01-01T00:00:00"),
    updatedAt: new Date("2026-06-15T12:00:00"),
    deleted: false,
    overview: "",
    releaseDate: "2020-01-01",
    voteAverage: 7.5,
    voteCount: 100,
    popularity: 50,
    genres: [],
    originalLanguage: "en",
    originalTitle: "Test Item",
    tagline: "",
    homepage: "",
    posterPath: null,
    backdropPath: null,
    ...overrides,
  } as Item;
}

describe("dedupeWatchedItems", () => {
  test("counts each TV show once, keeping the earliest-watched season", () => {
    const early = makeItem({
      id: "s1",
      mediaType: "tv",
      tmdbId: 42,
      watchedAt: new Date("2026-03-01T00:00:00"),
      updatedAt: new Date("2026-05-01T00:00:00"),
    });
    const late = makeItem({
      id: "s2",
      mediaType: "tv",
      tmdbId: 42,
      watchedAt: new Date("2026-05-01T00:00:00"),
      updatedAt: new Date("2026-03-01T00:00:00"),
    });
    const movie = makeItem({ id: "m1", mediaType: "movie", tmdbId: 7 });

    const result = dedupeWatchedItems([late, early, movie]);
    expect(result).toHaveLength(2);
    const show = result.find((item) => item.mediaType === "tv");
    // Should keep the season with the earliest watchedAt, not updatedAt
    expect(show?.id).toBe("s1");
  });

  test("excludes unwatched items", () => {
    const toWatch = makeItem({ id: "t1", status: "to_watch" });
    const watching = makeItem({ id: "w1", status: "watching" });
    expect(dedupeWatchedItems([toWatch, watching])).toHaveLength(0);
  });
});

describe("computeStreaks", () => {
  test("computes the longest streak across gaps", () => {
    const items = [
      makeItem({ id: "a", watchedAt: new Date("2026-01-01T00:00:00") }),
      makeItem({ id: "b", watchedAt: new Date("2026-01-02T00:00:00") }),
      makeItem({ id: "c", watchedAt: new Date("2026-01-03T00:00:00") }),
      makeItem({ id: "d", watchedAt: new Date("2026-02-01T00:00:00") }),
    ];
    expect(computeStreaks(items)).toEqual({ longest: 3, current: 0 });
  });

  test("current streak is alive when the last watched day is today or yesterday", () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const alive = [
      makeItem({ id: "a", watchedAt: twoDaysAgo }),
      makeItem({ id: "b", watchedAt: yesterday }),
      makeItem({ id: "c", watchedAt: today }),
    ];
    expect(computeStreaks(alive).current).toBe(3);

    const stale = [
      makeItem({ id: "a", watchedAt: twoDaysAgo }),
      makeItem({ id: "b", watchedAt: new Date(today.getTime() - 5 * 86400000) }),
    ];
    expect(computeStreaks(stale).current).toBe(0);
  });

  test("empty library yields zero streaks", () => {
    expect(computeStreaks([])).toEqual({ longest: 0, current: 0 });
  });

  test("items without watchedAt do not contribute to streaks", () => {
    const items = [
      makeItem({ id: "a", updatedAt: new Date("2026-01-01T00:00:00"), watchedAt: undefined }),
      makeItem({ id: "b", updatedAt: new Date("2026-01-02T00:00:00"), watchedAt: undefined }),
    ];
    expect(computeStreaks(items)).toEqual({ longest: 0, current: 0 });
  });
});

describe("computeTopBy and friends", () => {
  const items = [
    makeItem({ id: "1", director: "Director A", genres: [{ id: 1, name: "Drama" } as never] }),
    makeItem({ id: "2", director: "Director A", genres: [{ id: 1, name: "Drama" } as never] }),
    makeItem({ id: "3", director: "Director B", genres: [{ id: 2, name: "Comedy" } as never] }),
  ];

  test("counts by key, sorts descending, and limits", () => {
    const result = computeTopBy(items, (item) => item.director || null, 5);
    expect(result).toEqual([
      { name: "Director A", value: 2 },
      { name: "Director B", value: 1 },
    ]);
  });

  test("genre counts span multi-genre items", () => {
    const multi = makeItem({
      id: "4",
      genres: [
        { id: 1, name: "Drama" } as never,
        { id: 3, name: "Action" } as never,
      ],
    });
    const result = computeTopGenres([...items, multi], 5);
    expect(result[0]).toEqual({ name: "Drama", value: 3 });
  });

  test("top rated sorts by voteAverage descending", () => {
    const rated = [
      makeItem({ id: "1", voteAverage: 6 }),
      makeItem({ id: "2", voteAverage: 9 }),
      makeItem({ id: "3", voteAverage: null }),
      makeItem({ id: "4", voteAverage: 7.5 }),
    ];
    const result = computeTopRated(rated, 5);
    expect(result.map((entry) => entry.name)).toEqual([
      "Test Item",
      "Test Item",
      "Test Item",
    ]);
    expect(result[0].value).toBe(9);
  });

  test("decadeKeyOf buckets release years", () => {
    expect(decadeKeyOf(makeItem({ id: "1", releaseDate: "1994-05-01" }))).toBe("1990s");
    expect(decadeKeyOf(makeItem({ id: "2", releaseDate: null }))).toBeNull();
  });
});

describe("computeOverviewStats", () => {
  test("computes totals, completion, and averages", () => {
    const items = [
      makeItem({ id: "1", status: "watched", runtime: 120, voteAverage: 8 }),
      makeItem({
        id: "2",
        status: "watched",
        mediaType: "tv",
        episodeRunTime: [45, 45],
        numberOfEpisodes: 10,
        voteAverage: 6,
      }),
      makeItem({ id: "3", status: "to_watch", runtime: 90 }),
    ];
    const stats = computeOverviewStats(items);
    expect(stats.total).toBe(3);
    expect(stats.watched).toBe(2);
    expect(stats.completionPercentage).toBe(67);
    expect(stats.movieCount).toBe(1);
    expect(stats.tvCount).toBe(1);
    expect(stats.averageRating).toBe(7);
    // 120m movie + (45m avg × 10 episodes) TV = 570m = 9.5h -> rounds to 10h
    expect(stats.hoursWatched).toBe(10);
  });

  test("hours watched sums movie runtimes and estimated TV hours", () => {
    const items = [
      makeItem({ id: "1", status: "watched", runtime: 120 }),
      makeItem({
        id: "2",
        status: "watched",
        mediaType: "tv",
        episodeRunTime: [45],
        numberOfEpisodes: 10,
      }),
    ];
    const stats = computeOverviewStats(items);
    // 120m + 450m = 570m = 9.5h -> rounds to 10h
    expect(stats.hoursWatched).toBe(10);
    expect(stats.hoursToWatch).toBe(0);
  });

  test("year-over-year compares against last year", () => {
    const thisYear = new Date().getFullYear();
    const items = [
      makeItem({ id: "1", watchedAt: new Date(`${thisYear}-06-01T00:00:00`) }),
      makeItem({ id: "2", watchedAt: new Date(`${thisYear}-07-01T00:00:00`) }),
      makeItem({ id: "3", watchedAt: new Date(`${thisYear - 1}-06-01T00:00:00`) }),
    ];
    const stats = computeOverviewStats(items);
    expect(stats.watchedYearOverYear.current).toBe(2);
    expect(stats.watchedYearOverYear.previous).toBe(1);
    expect(stats.watchedYearOverYear.deltaPercent).toBe(100);
  });
});

describe("time series", () => {
  test("daily series fills zeros within the window and trims leading empties", () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const threeDaysAgo = new Date(today);
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const items = [makeItem({ id: "1", watchedAt: threeDaysAgo })];
    const series = computeDailySeries(items, 30);
    expect(series).toHaveLength(4);
    expect(series[series.length - 1].count).toBe(0);
    expect(series.find((point) => point.count === 1)?.count).toBe(1);
  });

  test("daily series counts deduplicated TV shows once", () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const items = [
      makeItem({ id: "s1", mediaType: "tv", tmdbId: 9, watchedAt: today }),
      makeItem({ id: "s2", mediaType: "tv", tmdbId: 9, watchedAt: today }),
    ];
    const series = computeDailySeries(items, 7);
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const point = series.find((entry) => entry.key === todayKey);
    expect(point?.count).toBe(1);
  });

  test("daily series hours aggregate per day", () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const items = [
      makeItem({ id: "1", runtime: 120, watchedAt: today }),
      makeItem({ id: "2", runtime: 60, watchedAt: today }),
    ];
    const series = computeDailySeries(items, 7);
    const point = series[series.length - 1];
    expect(point.count).toBe(2);
    expect(point.hours).toBe(180);
  });

  test("monthly series trims leading empty months", () => {
    const items = [
      makeItem({ id: "1", watchedAt: new Date("2026-06-15T00:00:00") }),
    ];
    // Window depends on the current date; just assert shape invariants.
    const series = computeMonthlySeries(items, 12);
    expect(series.length).toBeGreaterThan(0);
    expect(series[0].count).toBeGreaterThan(0);
  });

  test("heatmap cells cover the full window with no trimming", () => {
    const items = [
      makeItem({ id: "1", watchedAt: new Date() }),
    ];
    const cells = computeHeatmapCells(items, 365);
    expect(cells).toHaveLength(365);
    expect(cells.filter((cell) => cell.count > 0)).toHaveLength(1);
  });
});

describe("day of week", () => {
  test("counts watched items per weekday (Sunday-first)", () => {
    const items = [
      makeItem({ id: "1", watchedAt: new Date("2026-06-07T00:00:00") }), // Sunday
      makeItem({ id: "2", watchedAt: new Date("2026-06-08T00:00:00") }), // Monday
      makeItem({ id: "3", watchedAt: new Date("2026-06-08T00:00:00") }), // Monday
    ];
    const counts = computeDayOfWeekCounts(items);
    expect(counts[0]).toBe(1); // Sunday
    expect(counts[1]).toBe(2); // Monday
  });
});

describe("runtime stats", () => {
  test("averages movie runtimes and episode runtimes", () => {
    const items = [
      makeItem({ id: "1", runtime: 100 }),
      makeItem({ id: "2", runtime: 140 }),
      makeItem({
        id: "3",
        mediaType: "tv",
        episodeRunTime: [40, 50],
        numberOfEpisodes: 8,
      }),
    ];
    const stats = computeRuntimeStats(items);
    expect(stats.averageMovieRuntime).toBe(120);
    expect(stats.averageEpisodeRuntime).toBe(45);
    expect(stats.longestMovie).toEqual({ title: "Test Item", runtime: 140 });
  });
});

describe("formatters", () => {
  test("formatHours switches to days past 24h", () => {
    expect(formatHours(0)).toBe("0h");
    expect(formatHours(18)).toBe("18h");
    expect(formatHours(142)).toBe("5d 22h");
    expect(formatHours(120)).toBe("5d");
  });

  test("formatMinutes splits hours and minutes", () => {
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(108)).toBe("1h 48m");
    expect(formatMinutes(120)).toBe("2h");
  });
});

describe("URL param parsing", () => {
  test("parseStatsRangeParam validates ranges", () => {
    expect(parseStatsRangeParam("30")).toBe("30");
    expect(parseStatsRangeParam("all")).toBe("all");
    expect(parseStatsRangeParam("bogus")).toBe("90");
    expect(parseStatsRangeParam(null)).toBe("90");
  });

  test("parseStatsChartParam validates chart type", () => {
    expect(parseStatsChartParam("monthly")).toBe("monthly");
    expect(parseStatsChartParam("daily")).toBe("daily");
    expect(parseStatsChartParam(null)).toBe("daily");
  });

  test("parseWatchedParam accepts a day or a month", () => {
    const day = parseWatchedParam("2026-06-15");
    expect(day).not.toBeNull();
    expect(day?.start.getFullYear()).toBe(2026);
    expect(day?.start.getMonth()).toBe(5);
    expect(day?.start.getDate()).toBe(15);
    expect(day?.end.getDate()).toBe(15);

    const month = parseWatchedParam("2026-06");
    expect(month).not.toBeNull();
    expect(month?.start.getDate()).toBe(1);
    expect(month?.end.getDate()).toBe(30);
  });

  test("parseWatchedParam rejects malformed values", () => {
    expect(parseWatchedParam("2026-13")).toBeNull();
    expect(parseWatchedParam("not-a-date")).toBeNull();
    expect(parseWatchedParam("2026-06-32")).toBeNull();
    expect(parseWatchedParam(null)).toBeNull();
  });

  test("formatWatchedParam round-trips", () => {
    const day = parseWatchedParam("2026-06-15");
    expect(formatWatchedParam(day as never)).toBe("2026-06-15");
    const month = parseWatchedParam("2026-06");
    expect(formatWatchedParam(month as never)).toBe("2026-06");
  });
});

describe("watchedAt is the only watched-date source", () => {
  test("stats use watchedAt, not updatedAt", () => {
    const thisYear = new Date().getFullYear();
    const items = [
      makeItem({
        id: "1",
        watchedAt: new Date(`${thisYear}-01-15T00:00:00`),
        updatedAt: new Date(`${thisYear - 1}-06-15T00:00:00`),
      }),
    ];
    const stats = computeOverviewStats(items);
    // watchedAt is this year, updatedAt is last year — stats use watchedAt
    expect(stats.watchedYearOverYear.current).toBe(1);
    expect(stats.watchedYearOverYear.previous).toBe(0);
  });

  test("an item without watchedAt is not counted as watched this year", () => {
    const thisYear = new Date().getFullYear();
    const items = [
      makeItem({
        id: "1",
        watchedAt: undefined,
        updatedAt: new Date(`${thisYear}-01-15T00:00:00`),
      }),
    ];
    const stats = computeOverviewStats(items);
    expect(stats.watchedYearOverYear.current).toBe(0);
  });
});
