import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import type { YearInterval } from "../../../components/filters";
import { ITEM_STATUS, ROUTES } from "../../../constants";
import { useLibraryItems } from "../../../features/library/hooks/useLibraryItems";
import type { Item } from "../../../state/item";
import { DailyLineChart } from "./DailyLineChart";
import { MonthlyBarChart } from "./MonthlyBarChart";
import "../styles/library-stats-section.scss";
import { RecentlyWatchedSection } from "./RecentlyWatchedSection";

/**
 * Library stats section component
 * Displays statistics about the user's library including directors, production companies, and a time graph
 */
type ChartType = "daily" | "monthly";

export function LibraryStatsSection() {
  const { items } = useLibraryItems();
  const navigate = useNavigate();
  const [chartType, setChartType] = useState<ChartType>("monthly");

  /**
   * Gets genre ID from genre name
   */
  const getGenreIdFromName = (genreName: string): number | null => {
    for (const item of items) {
      const genre = item.genres?.find((g) => g.name === genreName);
      if (genre) {
        return genre.id;
      }
    }
    return null;
  };

  /**
   * Converts decade name (e.g., "1990s") to YearInterval
   */
  const decadeToYearInterval = (decade: string): YearInterval | null => {
    const decadeMap: Record<string, YearInterval> = {
      before_1940: "before_1940",
      "1940s": "1940s",
      "1950s": "1950s",
      "1960s": "1960s",
      "1970s": "1970s",
      "1980s": "1980s",
      "1990s": "1990s",
      "2000s": "2000s",
      "2010s": "2010s",
      "2020s": "2020s",
    };
    return decadeMap[decade] || null;
  };

  /**
   * Navigates to library with director filter
   */
  const handleDirectorClick = (directorName: string) => {
    const params = new URLSearchParams();
    params.set("director", directorName);
    navigate(`${ROUTES.LIBRARY}?${params.toString()}`);
  };

  /**
   * Navigates to library with production company filter
   */
  const handleProductionCompanyClick = (companyName: string) => {
    const params = new URLSearchParams();
    params.set("productionCompany", companyName);
    navigate(`${ROUTES.LIBRARY}?${params.toString()}`);
  };

  /**
   * Navigates to library with genre filter
   */
  const handleGenreClick = (genreName: string) => {
    const genreId = getGenreIdFromName(genreName);
    if (genreId !== null) {
      const params = new URLSearchParams();
      params.set("genres", genreId.toString());
      navigate(`${ROUTES.LIBRARY}?${params.toString()}`);
    }
  };

  /**
   * Navigates to library with decade/year filter
   */
  const handleDecadeClick = (decadeName: string) => {
    const yearInterval = decadeToYearInterval(decadeName);
    if (yearInterval) {
      const params = new URLSearchParams();
      params.set("years", yearInterval);
      navigate(`${ROUTES.LIBRARY}?${params.toString()}`);
    }
  };

  /**
   * Navigates to library with production country filter
   */
  const handleCountryClick = (countryName: string) => {
    const params = new URLSearchParams();
    params.set("productionCountry", countryName);
    navigate(`${ROUTES.LIBRARY}?${params.toString()}`);
  };

  /**
   * Calculates overview statistics (different from homepage stats)
   */
  const stats = useMemo(() => {
    const total = items.length;
    const watched = items.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    ).length;

    // Total hours watched (movies + TV)
    const watchedItems = items.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    );
    const watchedMovies = watchedItems.filter(
      (item) => item.mediaType === "movie" && item.runtime
    );
    const watchedMovieHours = watchedMovies.reduce(
      (sum, item) => sum + (item.runtime || 0),
      0
    );
    const watchedTvShows = watchedItems.filter(
      (item) => item.mediaType === "tv"
    );
    // Estimate TV hours: average episode runtime * number of episodes
    const watchedTvHours = watchedTvShows.reduce((sum, item) => {
      const avgEpisodeRuntime =
        item.episodeRunTime && item.episodeRunTime.length > 0
          ? item.episodeRunTime.reduce((a, b) => a + b, 0) /
            item.episodeRunTime.length
          : 45; // Default to 45 minutes if not available
      const episodes = item.numberOfEpisodes || 0;
      return sum + avgEpisodeRuntime * episodes;
    }, 0);
    const totalHoursWatched = Math.round(
      (watchedMovieHours + watchedTvHours) / 60
    );

    // Total hours to watch
    const toWatchItems = items.filter(
      (item) => item.status === ITEM_STATUS.TO_WATCH
    );
    const toWatchMovies = toWatchItems.filter(
      (item) => item.mediaType === "movie" && item.runtime
    );
    const toWatchMovieHours = toWatchMovies.reduce(
      (sum, item) => sum + (item.runtime || 0),
      0
    );
    const toWatchTvShows = toWatchItems.filter(
      (item) => item.mediaType === "tv"
    );
    const toWatchTvHours = toWatchTvShows.reduce((sum, item) => {
      const avgEpisodeRuntime =
        item.episodeRunTime && item.episodeRunTime.length > 0
          ? item.episodeRunTime.reduce((a, b) => a + b, 0) /
            item.episodeRunTime.length
          : 45;
      const episodes = item.numberOfEpisodes || 0;
      return sum + avgEpisodeRuntime * episodes;
    }, 0);
    const totalHoursToWatch = Math.round(
      (toWatchMovieHours + toWatchTvHours) / 60
    );

    // Average items per month
    const watchedDates = watchedItems
      .map((item) => item.updatedAt)
      .filter((date) => date != null)
      .sort((a, b) => a.getTime() - b.getTime());

    let averageItemsPerMonth = 0;
    if (watchedDates.length > 0) {
      const firstDate = watchedDates[0];
      const lastDate = watchedDates[watchedDates.length - 1];
      const monthsDiff =
        (lastDate.getFullYear() - firstDate.getFullYear()) * 12 +
        (lastDate.getMonth() - firstDate.getMonth()) +
        1; // +1 to include both months
      averageItemsPerMonth =
        monthsDiff > 0
          ? Math.round((watchedDates.length / monthsDiff) * 10) / 10
          : watchedDates.length;
    }

    // Longest watch streak (consecutive days)
    let longestStreak = 0;
    if (watchedDates.length > 0) {
      const uniqueDays = new Set<string>();
      watchedDates.forEach((date) => {
        const dayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
        uniqueDays.add(dayKey);
      });

      const sortedDays = Array.from(uniqueDays)
        .map((dayKey) => {
          const [year, month, day] = dayKey.split("-").map(Number);
          return new Date(year, month, day);
        })
        .sort((a, b) => a.getTime() - b.getTime());

      let currentStreak = 1;
      let maxStreak = 1;

      for (let i = 1; i < sortedDays.length; i++) {
        const daysDiff =
          (sortedDays[i].getTime() - sortedDays[i - 1].getTime()) /
          (1000 * 60 * 60 * 24);
        if (daysDiff === 1) {
          currentStreak++;
          maxStreak = Math.max(maxStreak, currentStreak);
        } else {
          currentStreak = 1;
        }
      }
      longestStreak = maxStreak;
    }

    // Unique genres count
    const allGenres = new Set<number>();
    items.forEach((item) => {
      item.genres.forEach((genre) => allGenres.add(genre.id));
    });

    // Unique directors count (for movies) and creators (for TV)
    const uniqueDirectors = new Set<string>();
    items.forEach((item) => {
      const name = item.mediaType === "movie" ? item.director : item.creator;
      if (name) {
        uniqueDirectors.add(name);
      }
    });

    // Unique production companies count
    const uniqueProductionCompanies = new Set<string>();
    items.forEach((item) => {
      if (item.productionCompany) {
        uniqueProductionCompanies.add(item.productionCompany);
      }
    });

    // Completion percentage
    const completionPercentage =
      total > 0 ? Math.round((watched / total) * 100) : 0;

    return {
      total,
      watched,
      totalHoursWatched,
      totalHoursToWatch,
      averageItemsPerMonth,
      longestStreak,
      uniqueGenres: allGenres.size,
      uniqueDirectors: uniqueDirectors.size,
      uniqueProductionCompanies: uniqueProductionCompanies.size,
      completionPercentage,
    };
  }, [items]);

  /**
   * Gets unique watched items, grouping TV shows by tmdbId
   * For TV shows, only counts each show once (not per season)
   */
  const uniqueWatchedItems = useMemo(() => {
    const watchedItems = items.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    );

    // For TV shows, group by tmdbId to count each show only once
    const tvShowMap = new Map<number, Item>();
    const uniqueItems: Item[] = [];

    watchedItems.forEach((item) => {
      if (item.mediaType === "tv") {
        // For TV shows, only keep one item per tmdbId (prefer item without seasonNumber or first one)
        if (!tvShowMap.has(item.tmdbId)) {
          tvShowMap.set(item.tmdbId, item);
          uniqueItems.push(item);
        }
      } else {
        // Movies are always unique
        uniqueItems.push(item);
      }
    });

    return uniqueItems;
  }, [items]);

  /**
   * Gets most watched directors (for movies) and creators (for TV)
   * Only counts watched items, with TV shows counted as a whole
   */
  const mostWatchedDirectors = useMemo(() => {
    const directorCounts = new Map<string, number>();

    uniqueWatchedItems.forEach((item) => {
      const name = item.mediaType === "movie" ? item.director : item.creator;
      if (name) {
        directorCounts.set(name, (directorCounts.get(name) || 0) + 1);
      }
    });

    return Array.from(directorCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [uniqueWatchedItems]);

  /**
   * Gets most watched production companies
   * Only counts watched items, with TV shows counted as a whole
   */
  const mostWatchedProductionCompanies = useMemo(() => {
    const companyCounts = new Map<string, number>();

    uniqueWatchedItems.forEach((item) => {
      if (item.productionCompany) {
        companyCounts.set(
          item.productionCompany,
          (companyCounts.get(item.productionCompany) || 0) + 1
        );
      }
    });

    return Array.from(companyCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [uniqueWatchedItems]);

  /**
   * Gets most watched genres
   * Only counts watched items, with TV shows counted as a whole
   */
  const mostWatchedGenres = useMemo(() => {
    const genreCounts = new Map<string, number>();

    uniqueWatchedItems.forEach((item) => {
      item.genres.forEach((genre) => {
        const genreName = genre.name;
        genreCounts.set(genreName, (genreCounts.get(genreName) || 0) + 1);
      });
    });

    return Array.from(genreCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [uniqueWatchedItems]);

  /**
   * Gets most watched decades
   * Only counts watched items, with TV shows counted as a whole
   */
  const mostWatchedDecades = useMemo(() => {
    const decadeCounts = new Map<string, number>();

    uniqueWatchedItems.forEach((item) => {
      if (item.releaseDate) {
        const year = new Date(item.releaseDate).getFullYear();
        const decade = `${Math.floor(year / 10) * 10}s`;
        decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
      }
    });

    return Array.from(decadeCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [uniqueWatchedItems]);

  /**
   * Gets most watched countries
   * Only counts watched items, with TV shows counted as a whole
   */
  const mostWatchedCountries = useMemo(() => {
    const countryCounts = new Map<string, number>();

    uniqueWatchedItems.forEach((item) => {
      if (item.productionCountries && item.productionCountries.length > 0) {
        item.productionCountries.forEach((country) => {
          const countryName =
            typeof country === "string" ? country : country.name;
          if (countryName) {
            countryCounts.set(
              countryName,
              (countryCounts.get(countryName) || 0) + 1
            );
          }
        });
      }
    });

    return Array.from(countryCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [uniqueWatchedItems]);

  /**
   * Gets watched items grouped by day for the daily line chart
   */
  const watchedOverTimeDaily = useMemo(() => {
    const watchedItems = items.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    );

    // Group by day
    const dayCounts = new Map<string, number>();

    watchedItems.forEach((item) => {
      const date = item.updatedAt;
      // Use date string in YYYY-MM-DD format as key
      const dayKey = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      dayCounts.set(dayKey, (dayCounts.get(dayKey) || 0) + 1);
    });

    // Get last 90 days
    const allDays: Array<{ date: string; label: string; count: number }> = [];
    const now = new Date();
    now.setHours(0, 0, 0, 0); // Normalize to start of day

    for (let i = 89; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dayKey = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      
      // Format label: always show month and day
      const dayOfMonth = date.getDate();
      const monthName = date.toLocaleDateString("en-US", { month: "short" });
      const label = `${monthName} ${dayOfMonth}`;
      
      allDays.push({
        date: dayKey,
        label,
        count: dayCounts.get(dayKey) || 0,
      });
    }

    // Find first day with data (count > 0)
    const firstDataIndex = allDays.findIndex((d) => d.count > 0);
    
    // If no data found, return empty array
    if (firstDataIndex === -1) {
      return [];
    }

    // Return only days from first data point onwards
    return allDays.slice(firstDataIndex);
  }, [items]);

  /**
   * Gets watched items grouped by month for the monthly bar chart
   */
  const watchedOverTimeMonthly = useMemo(() => {
    const watchedItems = items.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    );

    // Group by month-year
    const monthCounts = new Map<string, number>();

    watchedItems.forEach((item) => {
      const date = item.updatedAt;
      const monthKey = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}`;
      monthCounts.set(monthKey, (monthCounts.get(monthKey) || 0) + 1);
    });

    // Get last 12 months
    const allMonths: Array<{ month: string; count: number }> = [];
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}`;
      const monthName = date.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
      });
      allMonths.push({
        month: monthName,
        count: monthCounts.get(monthKey) || 0,
      });
    }

    // Find first month with data (count > 0)
    const firstDataIndex = allMonths.findIndex((m) => m.count > 0);
    
    // If no data found, return empty array
    if (firstDataIndex === -1) {
      return [];
    }

    // Return only months from first data point onwards
    return allMonths.slice(firstDataIndex);
  }, [items]);

  /**
   * Gets the maximum count for the daily chart
   */
  const maxCountDaily = useMemo(() => {
    if (watchedOverTimeDaily.length === 0) {
      return 1;
    }
    const max = Math.max(...watchedOverTimeDaily.map((d) => d.count));
    return max > 0 ? max : 1;
  }, [watchedOverTimeDaily]);

  /**
   * Gets the maximum count for the monthly chart
   */
  const maxCountMonthly = useMemo(() => {
    if (watchedOverTimeMonthly.length === 0) {
      return 1;
    }
    const max = Math.max(...watchedOverTimeMonthly.map((m) => m.count));
    return max > 0 ? max : 1;
  }, [watchedOverTimeMonthly]);

  return (
    <div className="library-stats-section">
      {/* Basic Stats Section */}
      <div className="library-stats-section__card">
        <h2 className="library-stats-section__title">Overview</h2>
        <div className="library-stats-section__stats-grid">
          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-film" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {stats.total}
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
                {stats.watched}
              </div>
              <div className="library-stats-section__stat-label">Watched</div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-hourglass-half" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {stats.totalHoursToWatch}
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
                {stats.totalHoursWatched}
              </div>
              <div className="library-stats-section__stat-label">
                Hours Watched
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat library-stats-section__stat--info">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-percentage" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {stats.completionPercentage}%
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
                {stats.averageItemsPerMonth > 0
                  ? stats.averageItemsPerMonth.toFixed(1)
                  : "0"}
              </div>
              <div className="library-stats-section__stat-label">
                Avg Items/Month
              </div>
            </div>
          </div>

          <div className="library-stats-section__stat">
            <div className="library-stats-section__stat-icon">
              <i className="fas fa-fire" />
            </div>
            <div className="library-stats-section__stat-content">
              <div className="library-stats-section__stat-value">
                {stats.longestStreak} days
              </div>
              <div className="library-stats-section__stat-label">
                Longest Streak
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Watched Over Time Graph Section */}
      <div className="library-stats-section__card">
        <div className="library-stats-section__graph-header">
          <h2 className="library-stats-section__title">Watched Over Time</h2>
          <div className="library-stats-section__chart-tabs">
            <button
              type="button"
              className={`library-stats-section__chart-tab ${
                chartType === "daily"
                  ? "library-stats-section__chart-tab--active"
                  : ""
              }`}
              onClick={() => setChartType("daily")}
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
              onClick={() => setChartType("monthly")}
            >
              Monthly
            </button>
          </div>
        </div>
        <div className="library-stats-section__graph-container">
          {chartType === "daily" ? (
            <DailyLineChart
              data={watchedOverTimeDaily}
              maxCount={maxCountDaily}
              width={800}
              height={200}
            />
          ) : (
            <MonthlyBarChart
              data={watchedOverTimeMonthly}
              maxCount={maxCountMonthly}
              width={800}
              height={200}
            />
          )}
        </div>
      </div>

      {/* Recently Watched Section */}
      <div className="library-stats-section__recently-watched-wrapper">
        <RecentlyWatchedSection />
      </div>

      {/* Most Watched Directors Section */}
      {mostWatchedDirectors.length > 0 && (
        <div className="library-stats-section__card">
          <h2 className="library-stats-section__title">
            Most Watched Directors & Creators
          </h2>
          <div className="library-stats-section__list">
            {mostWatchedDirectors.map((director, index) => (
              <button
                key={director.name}
                type="button"
                className="library-stats-section__list-item library-stats-section__list-item--clickable"
                onClick={() => handleDirectorClick(director.name)}
                title={`View all items by ${director.name} in library`}
              >
                <div className="library-stats-section__list-rank">
                  {index + 1}
                </div>
                <div className="library-stats-section__list-content">
                  <div className="library-stats-section__list-name">
                    {director.name}
                  </div>
                </div>
                <div className="library-stats-section__list-count">
                  {director.count} {director.count === 1 ? "item" : "items"}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Most Watched Genres Section */}
      {mostWatchedGenres.length > 0 && (
        <div className="library-stats-section__card">
          <h2 className="library-stats-section__title">Most Watched Genres</h2>
          <div className="library-stats-section__list">
            {mostWatchedGenres.map((genre, index) => (
              <button
                key={genre.name}
                type="button"
                className="library-stats-section__list-item library-stats-section__list-item--clickable"
                onClick={() => handleGenreClick(genre.name)}
                title={`View all items in ${genre.name} genre in library`}
              >
                <div className="library-stats-section__list-rank">
                  {index + 1}
                </div>
                <div className="library-stats-section__list-content">
                  <div className="library-stats-section__list-name">
                    {genre.name}
                  </div>
                </div>
                <div className="library-stats-section__list-count">
                  {genre.count} {genre.count === 1 ? "item" : "items"}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Most Watched Production Companies Section */}
      {mostWatchedProductionCompanies.length > 0 && (
        <div className="library-stats-section__card">
          <h2 className="library-stats-section__title">
            Most Watched Production Companies
          </h2>
          <div className="library-stats-section__list">
            {mostWatchedProductionCompanies.map((company, index) => (
              <button
                key={company.name}
                type="button"
                className="library-stats-section__list-item library-stats-section__list-item--clickable"
                onClick={() => handleProductionCompanyClick(company.name)}
                title={`View all items by ${company.name} in library`}
              >
                <div className="library-stats-section__list-rank">
                  {index + 1}
                </div>
                <div className="library-stats-section__list-content">
                  <div className="library-stats-section__list-name">
                    {company.name}
                  </div>
                </div>
                <div className="library-stats-section__list-count">
                  {company.count} {company.count === 1 ? "item" : "items"}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Most Watched Decades Section */}
      {mostWatchedDecades.length > 0 && (
        <div className="library-stats-section__card">
          <h2 className="library-stats-section__title">Most Watched Decades</h2>
          <div className="library-stats-section__list">
            {mostWatchedDecades.map((decade, index) => (
              <button
                key={decade.name}
                type="button"
                className="library-stats-section__list-item library-stats-section__list-item--clickable"
                onClick={() => handleDecadeClick(decade.name)}
                title={`View all items from ${decade.name} in library`}
              >
                <div className="library-stats-section__list-rank">
                  {index + 1}
                </div>
                <div className="library-stats-section__list-content">
                  <div className="library-stats-section__list-name">
                    {decade.name}
                  </div>
                </div>
                <div className="library-stats-section__list-count">
                  {decade.count} {decade.count === 1 ? "item" : "items"}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Most Watched Countries Section */}
      {mostWatchedCountries.length > 0 && (
        <div className="library-stats-section__card">
          <h2 className="library-stats-section__title">
            Most Watched Countries
          </h2>
          <div className="library-stats-section__list">
            {mostWatchedCountries.map((country, index) => (
              <button
                key={country.name}
                type="button"
                className="library-stats-section__list-item library-stats-section__list-item--clickable"
                onClick={() => handleCountryClick(country.name)}
                title={`View all items from ${country.name} in library`}
              >
                <div className="library-stats-section__list-rank">
                  {index + 1}
                </div>
                <div className="library-stats-section__list-content">
                  <div className="library-stats-section__list-name">
                    {country.name}
                  </div>
                </div>
                <div className="library-stats-section__list-count">
                  {country.count} {country.count === 1 ? "item" : "items"}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
