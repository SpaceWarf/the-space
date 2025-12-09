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
   * Calculates library statistics
   */
  const stats = {
    total: items.length,
    movies: items.filter((item) => item.mediaType === "movie").length,
    tvSeries: items.filter((item) => item.mediaType === "tv").length,
    toWatch: items.filter((item) => item.status === ITEM_STATUS.TO_WATCH).length,
    watching: items.filter((item) => item.status === ITEM_STATUS.WATCHING).length,
    watched: items.filter((item) => item.status === ITEM_STATUS.WATCHED).length,
  };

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

