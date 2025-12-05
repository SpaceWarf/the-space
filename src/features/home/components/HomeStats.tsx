import { useNavigate } from "react-router";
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
    toWatch: items.filter((item) => item.status === "to_watch").length,
    watching: items.filter((item) => item.status === "watching").length,
    watched: items.filter((item) => item.status === "watched").length,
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
        params.set("status", "to_watch");
        break;
      case "watching":
        params.set("status", "watching");
        break;
      case "watched":
        params.set("status", "watched");
        break;
      case "total":
      default:
        // No filters for total - just navigate to library
        navigate("/library");
        return;
    }

    navigate(`/library?${params.toString()}`);
  };

  return (
    <div className="home-stats">
      <button
        type="button"
        className="home-stats__card"
        onClick={() => handleStatClick("total")}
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

