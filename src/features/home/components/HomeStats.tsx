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

  /**
   * Config-driven stat cards: one entry per card, mapped to identical markup,
   * aria-labels, and click-throughs as the original six copy-pasted buttons.
   */
  const statCards = [
    {
      type: "total",
      value: stats.total,
      label: "Total Items",
      icon: "fa-film",
      ariaLabel: `View all ${stats.total} items in library`,
    },
    {
      type: "movies",
      value: stats.movies,
      label: "Movies",
      icon: "fa-video",
      ariaLabel: `View ${stats.movies} movies in library`,
    },
    {
      type: "tvSeries",
      value: stats.tvSeries,
      label: "TV Series",
      icon: "fa-tv",
      ariaLabel: `View ${stats.tvSeries} TV series in library`,
    },
    {
      type: "toWatch",
      value: stats.toWatch,
      label: "To Watch",
      icon: "fa-clock",
      ariaLabel: `View ${stats.toWatch} items to watch in library`,
    },
    {
      type: "watching",
      value: stats.watching,
      label: "Watching",
      icon: "fa-play-circle",
      ariaLabel: `View ${stats.watching} items currently watching in library`,
    },
    {
      type: "watched",
      value: stats.watched,
      label: "Watched",
      icon: "fa-check-circle",
      ariaLabel: `View ${stats.watched} watched items in library`,
    },
  ];

  return (
    <div className="home-stats">
      {statCards.map((card) => (
        <button
          key={card.type}
          type="button"
          className="home-stats__card"
          onClick={() => handleStatClick(card.type)}
          aria-label={card.ariaLabel}
        >
          <div className="home-stats__icon">
            <i className={`fas ${card.icon}`} />
          </div>
          <div className="home-stats__content">
            <div className="home-stats__value">{card.value}</div>
            <div className="home-stats__label">{card.label}</div>
          </div>
        </button>
      ))}
    </div>
  );
}

