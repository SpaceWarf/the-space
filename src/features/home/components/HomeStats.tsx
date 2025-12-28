import { useMemo } from "react";
import { useNavigate } from "react-router";
import { ITEM_STATUS, ROUTES } from "../../../constants";
import type { Item } from "../../../state/item";
import "../styles/home-stats.scss";

/**
 * Home stats props
 */
type HomeStatsProps = {
  /** All items in the library */
  items: Item[];
};

/**
 * Home stats component
 * Displays statistics about the user's library
 */
export function HomeStats({ items }: HomeStatsProps) {
  const navigate = useNavigate();

  /**
   * Calculates library statistics, counting TV shows as unique items
   * For TV shows with multiple seasons, applies these rules:
   * - Count as "watching" if ANY season has status "watching"
   * - Count as "watched" if ALL seasons have status "watched"
   * - Count as "toWatch" if ANY season has status "toWatch" and NO season has status "watching"
   */
  const stats = useMemo(() => {
    // Group TV shows by tmdbId
    const tvShowMap = new Map<number, Item[]>();
    const movies: Item[] = [];

    items.forEach((item) => {
      if (item.mediaType === "tv") {
        if (!tvShowMap.has(item.tmdbId)) {
          tvShowMap.set(item.tmdbId, []);
        }
        tvShowMap.get(item.tmdbId)?.push(item);
      } else {
        movies.push(item);
      }
    });

    // Get unique TV shows (one representative per show)
    const uniqueTvShows: Item[] = Array.from(tvShowMap.values()).map(
      (seasons) => seasons[0]
    );

    // Count statuses for TV shows according to the rules
    const tvShowsWatching = uniqueTvShows.filter((show) => {
      const seasons = tvShowMap.get(show.tmdbId) || [];
      // Count as "watching" if ANY season has status "watching"
      return seasons.some((season) => season.status === ITEM_STATUS.WATCHING);
    });

    const tvShowsWatched = uniqueTvShows.filter((show) => {
      const seasons = tvShowMap.get(show.tmdbId) || [];
      // Count as "watched" if ALL seasons have status "watched"
      return (
        seasons.length > 0 &&
        seasons.every((season) => season.status === ITEM_STATUS.WATCHED)
      );
    });

    const tvShowsToWatch = uniqueTvShows.filter((show) => {
      const seasons = tvShowMap.get(show.tmdbId) || [];
      // Count as "toWatch" if ANY season has status "toWatch" and NO season has status "watching"
      const hasToWatch = seasons.some(
        (season) => season.status === ITEM_STATUS.TO_WATCH
      );
      const hasWatching = seasons.some(
        (season) => season.status === ITEM_STATUS.WATCHING
      );
      return hasToWatch && !hasWatching;
    });

    // Count statuses for movies
    const moviesToWatch = movies.filter(
      (item) => item.status === ITEM_STATUS.TO_WATCH
    );
    const moviesWatching = movies.filter(
      (item) => item.status === ITEM_STATUS.WATCHING
    );
    const moviesWatched = movies.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    );

    return {
      total: movies.length + uniqueTvShows.length,
      movies: movies.length,
      tvSeries: uniqueTvShows.length,
      toWatch: moviesToWatch.length + tvShowsToWatch.length,
      watching: moviesWatching.length + tvShowsWatching.length,
      watched: moviesWatched.length + tvShowsWatched.length,
    };
  }, [items]);

  /**
   * Handles stat card click - navigates to library with relevant filters
   */
  const handleStatClick = (type: string) => {
    const params = new URLSearchParams();

    switch (type) {
      case "movies":
        params.set("mediaType", "movie");
        break;
      case "tvSeries":
        params.set("mediaType", "tv");
        break;
      case "toWatch":
        params.set("status", ITEM_STATUS.TO_WATCH);
        break;
      case "watching":
        params.set("status", ITEM_STATUS.WATCHING);
        break;
      case "watched":
        params.set("status", ITEM_STATUS.WATCHED);
        break;
      case "total":
      default:
        // No filters for total - just navigate to library
        navigate(ROUTES.LIBRARY);
        return;
    }

    navigate(`${ROUTES.LIBRARY}?${params.toString()}`);
  };

  return (
    <div className="home-stats">
      <button
        type="button"
        className="home-stats__card"
        onClick={() => handleStatClick("total")}
        aria-label={`View all ${stats.total} items in library`}
      >
        <div className="home-stats__icon">
          <i className="fas fa-film" />
        </div>
        <div className="home-stats__content">
          <div className="home-stats__value">{stats.total}</div>
          <div className="home-stats__label">Total Items</div>
        </div>
      </button>

      <button
        type="button"
        className="home-stats__card"
        onClick={() => handleStatClick("movies")}
        aria-label={`View ${stats.movies} movies in library`}
      >
        <div className="home-stats__icon">
          <i className="fas fa-video" />
        </div>
        <div className="home-stats__content">
          <div className="home-stats__value">{stats.movies}</div>
          <div className="home-stats__label">Movies</div>
        </div>
      </button>

      <button
        type="button"
        className="home-stats__card"
        onClick={() => handleStatClick("tvSeries")}
        aria-label={`View ${stats.tvSeries} TV series in library`}
      >
        <div className="home-stats__icon">
          <i className="fas fa-tv" />
        </div>
        <div className="home-stats__content">
          <div className="home-stats__value">{stats.tvSeries}</div>
          <div className="home-stats__label">TV Series</div>
        </div>
      </button>

      <button
        type="button"
        className="home-stats__card"
        onClick={() => handleStatClick("toWatch")}
        aria-label={`View ${stats.toWatch} items to watch in library`}
      >
        <div className="home-stats__icon">
          <i className="fas fa-clock" />
        </div>
        <div className="home-stats__content">
          <div className="home-stats__value">{stats.toWatch}</div>
          <div className="home-stats__label">To Watch</div>
        </div>
      </button>

      <button
        type="button"
        className="home-stats__card"
        onClick={() => handleStatClick("watching")}
        aria-label={`View ${stats.watching} items currently watching in library`}
      >
        <div className="home-stats__icon">
          <i className="fas fa-play-circle" />
        </div>
        <div className="home-stats__content">
          <div className="home-stats__value">{stats.watching}</div>
          <div className="home-stats__label">Watching</div>
        </div>
      </button>

      <button
        type="button"
        className="home-stats__card"
        onClick={() => handleStatClick("watched")}
        aria-label={`View ${stats.watched} watched items in library`}
      >
        <div className="home-stats__icon">
          <i className="fas fa-check-circle" />
        </div>
        <div className="home-stats__content">
          <div className="home-stats__value">{stats.watched}</div>
          <div className="home-stats__label">Watched</div>
        </div>
      </button>
    </div>
  );
}

