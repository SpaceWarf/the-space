import { useMemo } from "react";
import { UI_CONSTANTS } from "../../../constants/ui";
import { ITEM_STATUS } from "../../../constants";
import type { Item } from "../../../state/item";

/**
 * Daily chart time-range options. "all" extends back to the first watched item.
 */
export type StatsRange = "30" | "90" | "365" | "all";

/**
 * Which value a time chart plots: item counts or watched hours.
 */
export type StatsMetric = "count" | "hours";

/**
 * A ranked list entry (name + numeric value) used by the MostWatchedListCard.
 */
export type RankedEntry = {
  name: string;
  value: number;
};

/**
 * One point on a time-series chart. `count` and `hours` are always both
 * available so the metric toggle can switch without recomputation.
 */
export type TimeSeriesPoint = {
  /** Stable key: "YYYY-MM-DD" for daily, "YYYY-MM" for monthly */
  key: string;
  /** Human-readable axis label */
  label: string;
  count: number;
  hours: number;
};

/**
 * Year-over-year comparison for a value (e.g. watched items this year vs last).
 */
export type YearOverYear = {
  current: number;
  previous: number;
  /** Percentage change; null when there is nothing to compare against */
  deltaPercent: number | null;
};

/**
 * Overview statistics derived from the library.
 */
export type OverviewStats = {
  total: number;
  watched: number;
  hoursWatched: number;
  hoursToWatch: number;
  completionPercentage: number;
  averageItemsPerMonth: number;
  longestStreak: number;
  currentStreak: number;
  movieCount: number;
  tvCount: number;
  averageRating: number | null;
  watchedYearOverYear: YearOverYear;
  hoursYearOverYear: YearOverYear;
};

/**
 * Runtime profile of watched items.
 */
export type RuntimeStats = {
  averageMovieRuntime: number | null;
  averageEpisodeRuntime: number | null;
  longestMovie: { title: string; runtime: number } | null;
};

/**
 * Computes the watched-hours value of a single item.
 * Movies use their runtime; TV shows estimate average episode runtime *
 * number of episodes (45-minute default when episode runtimes are missing).
 */
export function computeItemHours(item: Item): number {
  if (item.mediaType === "movie") {
    return item.runtime || 0;
  }
  const episodeRunTimes = item.episodeRunTime;
  const averageEpisodeRuntime =
    episodeRunTimes && episodeRunTimes.length > 0
      ? episodeRunTimes.reduce((sum, value) => sum + value, 0) /
        episodeRunTimes.length
      : 45;
  const episodes = item.numberOfEpisodes || 0;
  return averageEpisodeRuntime * episodes;
}

/**
 * Returns watched items with TV shows deduplicated by tmdbId: each show is
 * counted once, attributed to its earliest-watched season entry (watchedAt,
 * falling back to updatedAt). Movies pass through unchanged. Keeps the input
 * order of first appearance.
 */
export function dedupeWatchedItems(items: Item[]): Item[] {
  const earliestByTmdbId = new Map<number, Item>();
  const result: Item[] = [];
  items.forEach((item) => {
    if (item.status !== ITEM_STATUS.WATCHED) {
      return;
    }
    if (item.mediaType === "tv") {
      const existing = earliestByTmdbId.get(item.tmdbId);
      if (!existing) {
        earliestByTmdbId.set(item.tmdbId, item);
        result.push(item);
      } else {
        const candidateDate = item.watchedAt ?? item.updatedAt;
        const existingDate = existing.watchedAt ?? existing.updatedAt;
        if (
          candidateDate &&
          existingDate &&
          candidateDate.getTime() < existingDate.getTime()
        ) {
          // Replace in place so the earliest-watched season represents the show.
          const index = result.indexOf(existing);
          result[index] = item;
          earliestByTmdbId.set(item.tmdbId, item);
        }
      }
    } else {
      result.push(item);
    }
  });
  return result;
}

/**
 * Builds a "YYYY-MM-DD" day key for a date (local time).
 */
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Builds a "YYYY-MM" month key for a date (local time).
 */
function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}`;
}

/**
 * Computes the longest and current watch streaks (consecutive calendar days)
 * from watched items' watchedAt dates (falling back to updatedAt for items
 * that haven't been migrated yet). The current streak counts only while it
 * is still alive: the most recent watched day must be today or yesterday.
 */
export function computeStreaks(items: Item[]): {
  longest: number;
  current: number;
} {
  const uniqueDays = new Set<string>();
  items.forEach((item) => {
    if (item.status === ITEM_STATUS.WATCHED) {
      const date = item.watchedAt ?? item.updatedAt;
      if (date) {
        uniqueDays.add(dayKey(date));
      }
    }
  });
  if (uniqueDays.size === 0) {
    return { longest: 0, current: 0 };
  }

  const sortedDays = Array.from(uniqueDays)
    .map((key) => new Date(`${key}T00:00:00`))
    .sort((a, b) => a.getTime() - b.getTime());

  let longest = 1;
  let currentRun = 1;
  for (let i = 1; i < sortedDays.length; i++) {
    const daysDiff = Math.round(
      (sortedDays[i].getTime() - sortedDays[i - 1].getTime()) /
        (1000 * 60 * 60 * 24)
    );
    if (daysDiff === 1) {
      currentRun++;
      longest = Math.max(longest, currentRun);
    } else {
      currentRun = 1;
    }
  }

  // Current streak: the trailing run of consecutive days, but only if it ends
  // today or yesterday (otherwise the user has dropped the habit).
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lastDay = sortedDays[sortedDays.length - 1];
  const daysSinceLast = Math.round(
    (today.getTime() - lastDay.getTime()) / (1000 * 60 * 60 * 24)
  );
  const current = daysSinceLast <= 1 ? currentRun : 0;

  return { longest, current };
}

/**
 * Computes the year-over-year comparison for a value extractor over watched
 * items, keyed by watchedAt year (falling back to updatedAt for items that
 * haven't been migrated yet).
 */
function computeYearOverYear(
  items: Item[],
  valueOf: (item: Item) => number
): YearOverYear {
  const thisYear = new Date().getFullYear();
  let current = 0;
  let previous = 0;
  items.forEach((item) => {
    if (item.status !== ITEM_STATUS.WATCHED) {
      return;
    }
    const date = item.watchedAt ?? item.updatedAt;
    if (!date) {
      return;
    }
    const year = date.getFullYear();
    if (year === thisYear) {
      current += valueOf(item);
    } else if (year === thisYear - 1) {
      previous += valueOf(item);
    }
  });
  const deltaPercent =
    previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
  return { current, previous, deltaPercent };
}

/**
 * Computes all overview statistics from library items.
 */
export function computeOverviewStats(items: Item[]): OverviewStats {
  const total = items.length;
  const watchedItems = dedupeWatchedItems(items);
  const watched = watchedItems.length;

  const hoursWatched = watchedItems.reduce(
    (sum, item) => sum + computeItemHours(item),
    0
  );

  const toWatchItems = items.filter(
    (item) => item.status === ITEM_STATUS.TO_WATCH
  );
  const hoursToWatch = toWatchItems.reduce(
    (sum, item) => sum + computeItemHours(item),
    0
  );

  const completionPercentage =
    total > 0 ? Math.round((watched / total) * 100) : 0;

  // Average items per month, measured across the watched date span. Note:
  // TV shows are deduplicated, so this counts each show once.
  const watchedDates = watchedItems
    .map((item) => item.watchedAt ?? item.updatedAt)
    .filter((date): date is Date => date != null)
    .sort((a, b) => a.getTime() - b.getTime());

  let averageItemsPerMonth = 0;
  if (watchedDates.length > 0) {
    const firstDate = watchedDates[0];
    const lastDate = watchedDates[watchedDates.length - 1];
    const monthsDiff =
      (lastDate.getFullYear() - firstDate.getFullYear()) * 12 +
      (lastDate.getMonth() - firstDate.getMonth()) +
      1;
    averageItemsPerMonth =
      monthsDiff > 0
        ? Math.round((watchedDates.length / monthsDiff) * 10) / 10
        : watchedDates.length;
  }

  const { longest, current } = computeStreaks(items);

  const movieCount = watchedItems.filter(
    (item) => item.mediaType === "movie"
  ).length;
  const tvCount = watched - movieCount;

  const ratedWatched = watchedItems.filter(
    (item) => item.voteAverage !== null && item.voteAverage !== undefined
  );
  const averageRating =
    ratedWatched.length > 0
      ? ratedWatched.reduce((sum, item) => sum + (item.voteAverage || 0), 0) /
        ratedWatched.length
      : null;

  return {
    total,
    watched,
    hoursWatched: Math.round(hoursWatched / 60),
    hoursToWatch: Math.round(hoursToWatch / 60),
    completionPercentage,
    averageItemsPerMonth,
    longestStreak: longest,
    currentStreak: current,
    movieCount,
    tvCount,
    averageRating,
    watchedYearOverYear: computeYearOverYear(watchedItems, () => 1),
    hoursYearOverYear: computeYearOverYear(watchedItems, computeItemHours),
  };
}

/**
 * Counts watched items by a key extractor and returns the top `limit` entries,
 * highest first. TV shows are deduplicated by tmdbId before counting.
 */
export function computeTopBy(
  items: Item[],
  keyOf: (item: Item) => string | null,
  limit: number
): RankedEntry[] {
  const counts = new Map<string, number>();
  dedupeWatchedItems(items).forEach((item) => {
    const key = keyOf(item);
    if (key) {
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  });
  return Array.from(counts.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/**
 * Extracts the decade label ("1990s") from an item's release date.
 */
export function decadeKeyOf(item: Item): string | null {
  if (!item.releaseDate) {
    return null;
  }
  const year = new Date(item.releaseDate).getFullYear();
  if (!Number.isFinite(year)) {
    return null;
  }
  return `${Math.floor(year / 10) * 10}s`;
}

/**
 * Extracts the director (movies) or creator (TV) name.
 */
export function directorKeyOf(item: Item): string | null {
  return item.mediaType === "movie" ? item.director || null : item.creator || null;
}

/**
 * Extracts an item's first production company name.
 */
export function companyKeyOf(item: Item): string | null {
  return item.productionCompany || null;
}

/**
 * Extracts a production country name from an item.
 */
export function countryKeyOf(item: Item): string | null {
  if (!item.productionCountries || item.productionCountries.length === 0) {
    return null;
  }
  const country = item.productionCountries[0];
  if (!country) {
    return null;
  }
  return typeof country === "string" ? country : country.name || null;
}

/**
 * Computes the top 5 most-watched genres by name.
 */
export function computeTopGenres(items: Item[], limit: number): RankedEntry[] {
  const counts = new Map<string, number>();
  dedupeWatchedItems(items).forEach((item) => {
    item.genres?.forEach((genre) => {
      if (genre.name) {
        counts.set(genre.name, (counts.get(genre.name) || 0) + 1);
      }
    });
  });
  return Array.from(counts.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/**
 * Computes the top watched items by TMDB rating (voteAverage), watched only.
 */
export function computeTopRated(items: Item[], limit: number): RankedEntry[] {
  return dedupeWatchedItems(items)
    .filter((item) => item.voteAverage !== null && item.voteAverage !== undefined)
    .sort(
      (a, b) =>
        (b.voteAverage || 0) - (a.voteAverage || 0) ||
        a.title.localeCompare(b.title)
    )
    .slice(0, limit)
    .map((item) => ({ name: item.title, value: item.voteAverage || 0 }));
}

/**
 * Counts watched items by day of week (0 = Sunday … 6 = Saturday), keyed by
 * watchedAt (falling back to updatedAt). Returns a fixed 7-slot array
 * (Sunday-first).
 */
export function computeDayOfWeekCounts(items: Item[]): number[] {
  const counts = new Array<number>(7).fill(0);
  dedupeWatchedItems(items).forEach((item) => {
    const date = item.watchedAt ?? item.updatedAt;
    if (date) {
      counts[date.getDay()]++;
    }
  });
  return counts;
}

/**
 * Computes runtime statistics over watched items.
 */
export function computeRuntimeStats(items: Item[]): RuntimeStats {
  const watchedItems = dedupeWatchedItems(items);

  const movieRuntimes = watchedItems
    .filter((item) => item.mediaType === "movie" && item.runtime)
    .map((item) => item.runtime as number);
  const averageMovieRuntime =
    movieRuntimes.length > 0
      ? Math.round(
          movieRuntimes.reduce((sum, value) => sum + value, 0) /
            movieRuntimes.length
        )
      : null;

  const episodeRuntimes = watchedItems
    .filter((item) => item.mediaType === "tv")
    .flatMap((item) => item.episodeRunTime || [])
    .filter((value) => value > 0);
  const averageEpisodeRuntime =
    episodeRuntimes.length > 0
      ? Math.round(
          episodeRuntimes.reduce((sum, value) => sum + value, 0) /
            episodeRuntimes.length
        )
      : null;

  let longestMovie: { title: string; runtime: number } | null = null;
  watchedItems.forEach((item) => {
    if (item.mediaType === "movie" && item.runtime) {
      if (!longestMovie || item.runtime > longestMovie.runtime) {
        longestMovie = { title: item.title, runtime: item.runtime };
      }
    }
  });

  return { averageMovieRuntime, averageEpisodeRuntime, longestMovie };
}

/**
 * Builds a daily time series of watched activity over the last `days` days
 * (or since the first watched item when `days` is null). Days with no activity
 * are filled with zeros; leading empty days are trimmed. TV shows are counted
 * once, on their earliest-watched season's day.
 */
export function computeDailySeries(
  items: Item[],
  days: number | null
): TimeSeriesPoint[] {
  const counts = new Map<string, { count: number; hours: number }>();
  dedupeWatchedItems(items).forEach((item) => {
    const date = item.watchedAt ?? item.updatedAt;
    if (!date) {
      return;
    }
    const key = dayKey(date);
    const entry = counts.get(key) || { count: 0, hours: 0 };
    entry.count++;
    entry.hours += computeItemHours(item);
    counts.set(key, entry);
  });

  const allDays: TimeSeriesPoint[] = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  if (days === null) {
    // "all": find the earliest watched day and build from there.
    const timestamps = Array.from(counts.keys()).sort();
    if (timestamps.length === 0) {
      return [];
    }
    const earliest = new Date(`${timestamps[0]}T00:00:00`);
    const totalDays =
      Math.round((now.getTime() - earliest.getTime()) / (1000 * 60 * 60 * 24)) +
      1;
    for (let offset = totalDays - 1; offset >= 0; offset--) {
      const date = new Date(now);
      date.setDate(date.getDate() - offset);
      const key = dayKey(date);
      const entry = counts.get(key);
      allDays.push({
        key,
        label: date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        count: entry?.count || 0,
        hours: entry?.hours || 0,
      });
    }
  } else {
    for (let offset = days - 1; offset >= 0; offset--) {
      const date = new Date(now);
      date.setDate(date.getDate() - offset);
      const key = dayKey(date);
      const entry = counts.get(key);
      allDays.push({
        key,
        label: date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        count: entry?.count || 0,
        hours: entry?.hours || 0,
      });
    }
  }

  // Trim leading empty days.
  const firstDataIndex = allDays.findIndex((point) => point.count > 0);
  if (firstDataIndex === -1) {
    return [];
  }
  return allDays.slice(firstDataIndex);
}

/**
 * Builds a monthly time series of watched activity over the last `months`
 * months. Empty months are filled with zeros; leading empty months are
 * trimmed. TV shows are counted once, on their earliest-watched season's
 * month.
 */
export function computeMonthlySeries(
  items: Item[],
  months: number
): TimeSeriesPoint[] {
  const counts = new Map<string, { count: number; hours: number }>();
  dedupeWatchedItems(items).forEach((item) => {
    const date = item.watchedAt ?? item.updatedAt;
    if (!date) {
      return;
    }
    const key = monthKey(date);
    const entry = counts.get(key) || { count: 0, hours: 0 };
    entry.count++;
    entry.hours += computeItemHours(item);
    counts.set(key, entry);
  });

  const allMonths: TimeSeriesPoint[] = [];
  const now = new Date();
  for (let offset = months - 1; offset >= 0; offset--) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = monthKey(date);
    const entry = counts.get(key);
    allMonths.push({
      key,
      label: date.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      }),
      count: entry?.count || 0,
      hours: entry?.hours || 0,
    });
  }

  const firstDataIndex = allMonths.findIndex((point) => point.count > 0);
  if (firstDataIndex === -1) {
    return [];
  }
  return allMonths.slice(firstDataIndex);
}

/**
 * Builds a fixed-window daily activity series for the heatmap: exactly `days`
 * days ending today, zeros included (no trimming — the heatmap always shows
 * the full window). TV shows are counted once, on their earliest-watched
 * season's day.
 */
export function computeHeatmapCells(items: Item[], days: number): TimeSeriesPoint[] {
  const counts = new Map<string, number>();
  dedupeWatchedItems(items).forEach((item) => {
    const date = item.watchedAt ?? item.updatedAt;
    if (!date) {
      return;
    }
    const key = dayKey(date);
    counts.set(key, (counts.get(key) || 0) + 1);
  });

  const cells: TimeSeriesPoint[] = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  for (let offset = days - 1; offset >= 0; offset--) {
    const date = new Date(now);
    date.setDate(date.getDate() - offset);
    const key = dayKey(date);
    cells.push({
      key,
      label: date.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      count: counts.get(key) || 0,
      hours: 0,
    });
  }
  return cells;
}

/**
 * Formats a duration in hours as a compact human string: under a day shows
 * hours ("18h"), otherwise days and hours ("5d 22h").
 */
export function formatHours(hours: number): string {
  if (hours <= 0) {
    return "0h";
  }
  if (hours < 24) {
    return `${Math.round(hours)}h`;
  }
  const days = Math.floor(hours / 24);
  const remainder = Math.round(hours % 24);
  return remainder > 0 ? `${days}d ${remainder}h` : `${days}d`;
}

/**
 * Formats minutes as a compact human string ("1h 48m", "45m").
 */
export function formatMinutes(minutes: number): string {
  if (minutes <= 0) {
    return "0m";
  }
  if (minutes < 60) {
    return `${Math.round(minutes)}m`;
  }
  const hours = Math.floor(minutes / 60);
  const remainder = Math.round(minutes % 60);
  return remainder > 0 ? `${hours}h ${remainder}m` : `${hours}h`;
}

/**
 * Parses a daily chart range URL param value.
 */
export function parseStatsRangeParam(value: string | null): StatsRange {
  if (value === "30" || value === "90" || value === "365" || value === "all") {
    return value;
  }
  return "90";
}

/**
 * Parses a chart-type URL param value.
 */
export function parseStatsChartParam(value: string | null): "daily" | "monthly" {
  return value === "monthly" ? "monthly" : "daily";
}

/**
 * Hook exposing all profile stats-tab computations, memoized against the
 * items array. Pure computation lives in the exported functions above so it
 * can be unit-tested without React.
 */
export function useLibraryStats(
  items: Item[],
  dailyRange: StatsRange
): {
  overview: OverviewStats;
  topDirectors: RankedEntry[];
  topGenres: RankedEntry[];
  topCompanies: RankedEntry[];
  topDecades: RankedEntry[];
  topCountries: RankedEntry[];
  topRated: RankedEntry[];
  dayOfWeekCounts: number[];
  runtime: RuntimeStats;
  dailySeries: TimeSeriesPoint[];
  monthlySeries: TimeSeriesPoint[];
  heatmapCells: TimeSeriesPoint[];
} {
  const overview = useMemo(() => computeOverviewStats(items), [items]);
  const topDirectors = useMemo(
    () =>
      computeTopBy(items, directorKeyOf, UI_CONSTANTS.STATS_TOP_LIST_SIZE),
    [items]
  );
  const topGenres = useMemo(
    () => computeTopGenres(items, UI_CONSTANTS.STATS_TOP_LIST_SIZE),
    [items]
  );
  const topCompanies = useMemo(
    () =>
      computeTopBy(items, companyKeyOf, UI_CONSTANTS.STATS_TOP_LIST_SIZE),
    [items]
  );
  const topDecades = useMemo(
    () =>
      computeTopBy(items, decadeKeyOf, UI_CONSTANTS.STATS_TOP_LIST_SIZE),
    [items]
  );
  const topCountries = useMemo(
    () =>
      computeTopBy(items, countryKeyOf, UI_CONSTANTS.STATS_TOP_LIST_SIZE),
    [items]
  );
  const topRated = useMemo(
    () => computeTopRated(items, UI_CONSTANTS.STATS_TOP_LIST_SIZE),
    [items]
  );
  const dayOfWeekCounts = useMemo(() => computeDayOfWeekCounts(items), [items]);
  const runtime = useMemo(() => computeRuntimeStats(items), [items]);
  const dailySeries = useMemo(
    () =>
      computeDailySeries(
        items,
        dailyRange === "all" ? null : Number(dailyRange)
      ),
    [items, dailyRange]
  );
  const monthlySeries = useMemo(
    () => computeMonthlySeries(items, 12),
    [items]
  );
  const heatmapCells = useMemo(
    () => computeHeatmapCells(items, UI_CONSTANTS.STATS_HEATMAP_DAYS),
    [items]
  );

  return {
    overview,
    topDirectors,
    topGenres,
    topCompanies,
    topDecades,
    topCountries,
    topRated,
    dayOfWeekCounts,
    runtime,
    dailySeries,
    monthlySeries,
    heatmapCells,
  };
}
