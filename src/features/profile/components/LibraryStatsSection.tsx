import { useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ROUTES } from "../../../constants";
import { useLibraryItems } from "../../../features/library/hooks/useLibraryItems";
import type { YearOverYear } from "../hooks/useLibraryStats";
import {
  formatHours,
  formatMinutes,
  parseStatsChartParam,
  parseStatsRangeParam,
  useLibraryStats,
  type StatsMetric,
  type StatsRange,
  type TimeSeriesPoint,
} from "../hooks/useLibraryStats";
import { DailyLineChart } from "./DailyLineChart";
import { HeatmapCalendar } from "./HeatmapCalendar";
import { MonthlyBarChart } from "./MonthlyBarChart";
import { MostWatchedListCard } from "./MostWatchedListCard";
import { RecentlyWatchedSection } from "./RecentlyWatchedSection";
import "../styles/library-stats-section.scss";

/**
 * Daily chart range options (label + URL param value)
 */
const RANGE_OPTIONS: Array<{ label: string; value: StatsRange }> = [
  { label: "30d", value: "30" },
  { label: "90d", value: "90" },
  { label: "1y", value: "365" },
  { label: "All", value: "all" },
];

/**
 * Metric options for the time charts
 */
const METRIC_OPTIONS: Array<{ label: string; value: StatsMetric }> = [
  { label: "Count", value: "count" },
  { label: "Hours", value: "hours" },
];

/**
 * Day-of-week display order (Monday first) mapped onto getDay() indices
 * (0 = Sunday … 6 = Saturday)
 */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Formats a ranked-list value label as an item count
 */
function formatCount(value: number): string {
  return `${value} ${value === 1 ? "item" : "items"}`;
}

/**
 * Formats a rating value label
 */
function formatRating(value: number): string {
  return value.toFixed(1);
}

/**
 * Year-over-year delta badge shown beside overview tile values
 */
function DeltaBadge({ yoy }: { yoy: YearOverYear }) {
  if (yoy.deltaPercent === null) {
    if (yoy.previous === 0 && yoy.current > 0) {
      return (
        <span className="library-stats-section__delta library-stats-section__delta--new">
          new
        </span>
      );
    }
    return null;
  }
  if (yoy.deltaPercent === 0) {
    return (
      <span className="library-stats-section__delta library-stats-section__delta--flat">
        ±0% vs last year
      </span>
    );
  }
  const positive = yoy.deltaPercent > 0;
  return (
    <span
      className={`library-stats-section__delta ${
        positive
          ? "library-stats-section__delta--up"
          : "library-stats-section__delta--down"
      }`}
      title={`${yoy.current} this year vs ${yoy.previous} last year`}
    >
      {positive ? "▲" : "▼"} {Math.abs(yoy.deltaPercent)}% vs last year
    </span>
  );
}

/**
 * Library stats section component
 * Displays statistics about the user's library including overview tiles,
 * watched-over-time charts, an activity heatmap, and ranked most-watched
 * lists. All computation lives in `useLibraryStats`; this component is
 * layout only.
 */
export function LibraryStatsSection() {
  const { items } = useLibraryItems();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Chart type and daily range live in the URL so views are deep-linkable.
  const chartType = parseStatsChartParam(searchParams.get("chart"));
  const dailyRange = parseStatsRangeParam(searchParams.get("range"));

  const stats = useLibraryStats(items, dailyRange);
  const { overview } = stats;

  /**
   * Updates a URL param, preserving the others (functional form avoids
   * stale closures when several params change in quick succession)
   */
  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(updates).forEach(([key, value]) => {
          if (value === null) {
            next.delete(key);
          } else {
            next.set(key, value);
          }
        });
        return next;
      }, { replace: true });
    },
    [setSearchParams]
  );

  /**
   * Gets genre ID from genre name (for click-through to the library)
   */
  const genreIdByName = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((item) => {
      item.genres?.forEach((genre) => {
        if (!map.has(genre.name)) {
          map.set(genre.name, genre.id);
        }
      });
    });
    return map;
  }, [items]);

  /**
   * Navigates to the library with a single filter param
   */
  const navigateToLibrary = useCallback(
    (param: string, value: string) => {
      navigate(`${ROUTES.LIBRARY}?${param}=${encodeURIComponent(value)}`);
    },
    [navigate]
  );

  const handleDirectorClick = useCallback(
    (name: string) => navigateToLibrary("director", name),
    [navigateToLibrary]
  );
  const handleProductionCompanyClick = useCallback(
    (name: string) => navigateToLibrary("productionCompany", name),
    [navigateToLibrary]
  );
  const handleGenreClick = useCallback(
    (name: string) => {
      const genreId = genreIdByName.get(name);
      if (genreId !== undefined) {
        navigateToLibrary("genres", String(genreId));
      }
    },
    [genreIdByName, navigateToLibrary]
  );
  const handleDecadeClick = useCallback(
    (decadeName: string) => {
      // Decade names look like "1990s"; the URL param carries the start year.
      const startYear = Number.parseInt(decadeName, 10);
      if (Number.isFinite(startYear)) {
        navigateToLibrary("decade", String(startYear));
      }
    },
    [navigateToLibrary]
  );
  const handleCountryClick = useCallback(
    (name: string) => navigateToLibrary("productionCountry", name),
    [navigateToLibrary]
  );

  /**
   * Chart click-through: daily points filter by day, monthly bars by month
   */
  const handlePointClick = useCallback(
    (point: TimeSeriesPoint) => navigateToLibrary("watched", point.key),
    [navigateToLibrary]
  );

  const metric: StatsMetric =
    searchParams.get("metric") === "hours" ? "hours" : "count";

  const activeSeries =
    chartType === "daily" ? stats.dailySeries : stats.monthlySeries;

  // Max of the plotted value (count or hours, per the metric param)
  const plottedMaxValue = useMemo(() => {
    let max = 1;
    activeSeries.forEach((point) => {
      const value = metric === "hours" ? point.hours : point.count;
      max = Math.max(max, value);
    });
    return max;
  }, [activeSeries, metric]);

  /**
   * Day-of-week bars, Monday first
   */
  const dayOfWeekMax = useMemo(
    () => Math.max(1, ...stats.dayOfWeekCounts),
    [stats.dayOfWeekCounts]
  );

  const emptyListAction = { label: "Discover something to watch", href: ROUTES.DISCOVER };

  return (
    <div className="library-stats-section">
      {/* Overview */}
      <div className="library-stats-section__card library-stats-section__card--wide">
        <h2 className="library-stats-section__title">Overview</h2>
        <div className="library-stats-section__stats-grid">
          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-film" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.total}
              </div>
              <div className="library-stats-section__stat-label">
                Total Items
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-check-circle" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.watched}
              </div>
              <div className="library-stats-section__stat-label">
                Watched <DeltaBadge yoy={overview.watchedYearOverYear} />
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-hourglass-half" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {formatHours(overview.hoursToWatch)}
              </div>
              <div className="library-stats-section__stat-label">
                Hours To Watch
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-play-circle" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {formatHours(overview.hoursWatched)}
              </div>
              <div className="library-stats-section__stat-label">
                Hours Watched <DeltaBadge yoy={overview.hoursYearOverYear} />
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat library-stats-section__stat--info">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-percentage" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.completionPercentage}%
              </div>
              <div className="library-stats-section__stat-label">Complete</div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-calendar-alt" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.averageItemsPerMonth > 0
                  ? overview.averageItemsPerMonth.toFixed(1)
                  : "0"}
              </div>
              <div className="library-stats-section__stat-label">
                Avg Items/Month
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-video" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.movieCount}
              </div>
              <div className="library-stats-section__stat-label">
                Movies Watched
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-tv" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.tvCount}
              </div>
              <div className="library-stats-section__stat-label">
                TV Shows Watched
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-star" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.averageRating !== null
                  ? overview.averageRating.toFixed(1)
                  : "—"}
              </div>
              <div className="library-stats-section__stat-label">
                Avg Rating
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-fire" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.longestStreak} {overview.longestStreak === 1 ? "day" : "days"}
              </div>
              <div className="library-stats-section__stat-label">
                Longest Streak
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-bolt" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {overview.currentStreak} {overview.currentStreak === 1 ? "day" : "days"}
              </div>
              <div className="library-stats-section__stat-label">
                Current Streak
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Watched Over Time */}
      <div className="library-stats-section__card library-stats-section__card--wide">
        <div className="library-stats-section__graph-header">
          <h2 className="library-stats-section__title">Watched Over Time</h2>
          <div className="library-stats-section__chart-controls">
            <div className="library-stats-section__chart-tabs">
              <button
                type="button"
                className={`library-stats-section__chart-tab ${
                  chartType === "daily"
                    ? "library-stats-section__chart-tab--active"
                    : ""
                }`}
                onClick={() =>
                  updateParams({ chart: chartType === "daily" ? null : "daily" })
                }
              >
                Daily
              </button>
              <button
                type="button"
                className={`library-stats-section__chart-tab ${
                  chartType === "monthly"
                    ? "library-stats-section__chart-tab--active"
                    : ""
                }`}
                onClick={() =>
                  updateParams({ chart: chartType === "monthly" ? null : "monthly", range: null })
                }
              >
                Monthly
              </button>
            </div>
            {chartType === "daily" && (
              <div className="library-stats-section__chart-tabs">
                {RANGE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`library-stats-section__chart-tab ${
                      dailyRange === option.value
                        ? "library-stats-section__chart-tab--active"
                        : ""
                    }`}
                    onClick={() =>
                      updateParams({
                        range: option.value === "90" ? null : option.value,
                      })
                    }
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
            <div className="library-stats-section__chart-tabs">
              {METRIC_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`library-stats-section__chart-tab ${
                    metric === option.value
                      ? "library-stats-section__chart-tab--active"
                      : ""
                  }`}
                  onClick={() =>
                    updateParams({
                      metric: option.value === "count" ? null : option.value,
                    })
                  }
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="library-stats-section__graph-container">
          {chartType === "daily" ? (
            <DailyLineChart
              data={stats.dailySeries}
              maxValue={plottedMaxValue}
              metric={metric}
              onPointClick={handlePointClick}
            />
          ) : (
            <MonthlyBarChart
              data={stats.monthlySeries}
              maxValue={plottedMaxValue}
              metric={metric}
              onBarClick={handlePointClick}
            />
          )}
        </div>
      </div>

      {/* Activity heatmap */}
      {stats.heatmapCells.some((cell) => cell.count > 0) && (
        <div className="library-stats-section__card library-stats-section__card--wide">
          <h2 className="library-stats-section__title">Activity</h2>
          <HeatmapCalendar cells={stats.heatmapCells} />
        </div>
      )}

      {/* Recently Watched */}
      <div className="library-stats-section__recently-watched-wrapper">
        <RecentlyWatchedSection />
      </div>

      {/* Day of week */}
      <div className="library-stats-section__card">
        <h2 className="library-stats-section__title">Watching by Day of Week</h2>
        <div className="library-stats-section__day-of-week">
          {DAY_ORDER.map((dayIndex, position) => {
            const count = stats.dayOfWeekCounts[dayIndex];
            const heightPercent = (count / dayOfWeekMax) * 100;
            return (
              <div
                className="library-stats-section__day-column"
                key={DAY_LABELS[position]}
                title={`${DAY_LABELS[position]}: ${count} ${
                  count === 1 ? "item" : "items"
                } watched`}
              >
                <div className="library-stats-section__day-bar-track">
                  <div
                    className="library-stats-section__day-bar-fill"
                    style={{ height: `${count > 0 ? Math.max(heightPercent, 4) : 0}%` }}
                  />
                </div>
                <div className="library-stats-section__day-label">
                  {DAY_LABELS[position]}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Runtime profile */}
      <div className="library-stats-section__card">
        <h2 className="library-stats-section__title">Runtime Profile</h2>
        <div className="library-stats-section__runtime">
          <div className="library-stats-section__runtime-row">
            <span className="library-stats-section__runtime-label">
              Avg movie runtime
            </span>
            <span className="library-stats-section__runtime-value">
              {stats.runtime.averageMovieRuntime !== null
                ? formatMinutes(stats.runtime.averageMovieRuntime)
                : "—"}
            </span>
          </div>
          <div className="library-stats-section__runtime-row">
            <span className="library-stats-section__runtime-label">
              Avg episode runtime
            </span>
            <span className="library-stats-section__runtime-value">
              {stats.runtime.averageEpisodeRuntime !== null
                ? formatMinutes(stats.runtime.averageEpisodeRuntime)
                : "—"}
            </span>
          </div>
          <div className="library-stats-section__runtime-row">
            <span className="library-stats-section__runtime-label">
              Longest movie watched
            </span>
            <span className="library-stats-section__runtime-value">
              {stats.runtime.longestMovie
                ? `${stats.runtime.longestMovie.title} (${formatMinutes(
                    stats.runtime.longestMovie.runtime
                  )})`
                : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Ranked most-watched lists */}
      <MostWatchedListCard
        title="Most Watched Directors & Creators"
        entries={stats.topDirectors}
        formatValue={formatCount}
        onSelect={handleDirectorClick}
        rowTitle={(name) => `View all items by ${name} in library`}
        emptyTitle="No directors yet"
        emptyDescription="Directors and creators appear here once you watch items with credited directors."
        emptyAction={emptyListAction}
      />
      <MostWatchedListCard
        title="Most Watched Genres"
        entries={stats.topGenres}
        formatValue={formatCount}
        onSelect={handleGenreClick}
        rowTitle={(name) => `View all ${name} items in library`}
        emptyTitle="No genres yet"
        emptyDescription="Genres appear here once you start watching items."
        emptyAction={emptyListAction}
      />
      <MostWatchedListCard
        title="Most Watched Production Companies"
        entries={stats.topCompanies}
        formatValue={formatCount}
        onSelect={handleProductionCompanyClick}
        rowTitle={(name) => `View all items by ${name} in library`}
        emptyTitle="No production companies yet"
        emptyDescription="Production companies appear here once you watch items with credited companies."
        emptyAction={emptyListAction}
      />
      <MostWatchedListCard
        title="Most Watched Decades"
        entries={stats.topDecades}
        formatValue={formatCount}
        onSelect={handleDecadeClick}
        rowTitle={(name) => `View all items from ${name} in library`}
        emptyTitle="No decades yet"
        emptyDescription="Decades appear here once you watch items with release dates."
        emptyAction={emptyListAction}
      />
      <MostWatchedListCard
        title="Most Watched Countries"
        entries={stats.topCountries}
        formatValue={formatCount}
        onSelect={handleCountryClick}
        rowTitle={(name) => `View all items from ${name} in library`}
        emptyTitle="No countries yet"
        emptyDescription="Production countries appear here once you watch items with credited countries."
        emptyAction={emptyListAction}
      />
      <MostWatchedListCard
        title="Top Rated Watched"
        entries={stats.topRated}
        formatValue={formatRating}
        emptyTitle="No rated items yet"
        emptyDescription="Rate items in your library to see your top rated picks here."
        emptyAction={emptyListAction}
      />
    </div>
  );
}
