import { TmdbService } from "../../../../services/tmdb";
import type { TmdbEnrichedItem } from "../../../../state/tmdb";

/**
 * SelectedItemPreview component props
 */
type SelectedItemPreviewProps = {
  /** Selected item */
  item: TmdbEnrichedItem;
};

/**
 * SelectedItemPreview component
 * Displays the selected item's poster and basic information
 */
export function SelectedItemPreview({ item }: SelectedItemPreviewProps) {
  return (
    <div className="add-item-modal__selected">
      <a
        href={TmdbService.getTmdbUrl(item.tmdbId, item.mediaType)}
        target="_blank"
        rel="noopener noreferrer"
        className="add-item-modal__selected-poster-link"
      >
        <img
          src={TmdbService.getImageUrl(item.posterPath)}
          alt={item.title}
          className="add-item-modal__selected-poster"
        />
        <div className="add-item-modal__selected-poster-icon">
          <i className="fas fa-external-link-alt" />
        </div>
      </a>
      <div className="add-item-modal__selected-info">
        <h3 className="add-item-modal__selected-title">{item.title}</h3>
        {item.mediaType === "movie" && item.director && (
          <p className="add-item-modal__selected-director">
            Directed by {item.director}
          </p>
        )}
        {item.mediaType === "tv" && item.creator && (
          <p className="add-item-modal__selected-director">
            Created by {item.creator}
          </p>
        )}
        {item.tagline && (
          <p className="add-item-modal__selected-tagline">{item.tagline}</p>
        )}
        <p className="add-item-modal__selected-overview">
          {item.overview || "No overview available."}
        </p>
      </div>
    </div>
  );
}

