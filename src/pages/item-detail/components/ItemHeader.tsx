import { TmdbService } from "../../../services/tmdb";
import type { Item } from "../../../state/item";
import { formatRuntime } from "../utils";

/**
 * ItemHeader component props
 */
type ItemHeaderProps = {
  /** The item to display */
  item: Item;
};

/**
 * ItemHeader component
 * Displays the item's poster, title, and basic information
 */
export function ItemHeader({ item }: ItemHeaderProps) {
  const posterUrl = TmdbService.getImageUrl(item.posterPath);

  return (
    <div className="item-detail__main">
      <div className="item-detail__poster">
        {posterUrl ? (
          <a
            href={TmdbService.getTmdbUrl(item.tmdbId, item.mediaType)}
            target="_blank"
            rel="noopener noreferrer"
            className="item-detail__poster-link"
          >
            <img src={posterUrl} alt={item.title} />
            <div className="item-detail__poster-icon">
              <i className="fas fa-external-link-alt" />
            </div>
          </a>
        ) : (
          <div className="item-detail__poster-placeholder">
            <i className="fas fa-image" />
            <span>No Poster</span>
          </div>
        )}
      </div>

      <div className="item-detail__info">
        <h1 className="item-detail__title">{item.title}</h1>
        {item.mediaType === "movie" && item.director && (
          <p className="item-detail__director">Directed by {item.director}</p>
        )}
        {item.mediaType === "tv" && item.creator && (
          <p className="item-detail__director">Created by {item.creator}</p>
        )}
        <div className="item-detail__meta">
          <span className="item-detail__type">
            {item.mediaType === "movie" ? "Movie" : "TV Series"}
          </span>
          {item.releaseDate && (
            <>
              <span className="item-detail__separator">•</span>
              <span className="item-detail__year">
                {new Date(item.releaseDate).getFullYear()}
              </span>
            </>
          )}
          {item.runtime && item.mediaType === "movie" && (
            <>
              <span className="item-detail__separator">•</span>
              <span className="item-detail__runtime">
                {formatRuntime(item.runtime)}
              </span>
            </>
          )}
          {item.episodeRunTime &&
            item.episodeRunTime.length > 0 &&
            item.mediaType === "tv" && (
              <>
                <span className="item-detail__separator">•</span>
                <span className="item-detail__runtime">
                  {formatRuntime(item.episodeRunTime[0])} per episode
                </span>
              </>
            )}
        </div>

        {item.voteAverage && item.voteAverage > 0 && (
          <div className="item-detail__rating">
            <span className="item-detail__rating-value">
              {item.voteAverage.toFixed(1)}
            </span>
            <i className="fas fa-star" />
          </div>
        )}

        {item.overview && (
          <p className="item-detail__overview">{item.overview}</p>
        )}
      </div>
    </div>
  );
}

