import { TmdbService } from "../../../../services/tmdb";
import type { TmdbEnrichedItem } from "../../../../state/tmdb";

type SelectedItemPreviewProps = {
  selectedItem: TmdbEnrichedItem;
};

/**
 * SelectedItemPreview component
 * Displays the selected item's poster, title, director/creator, tagline, and overview
 */
export function SelectedItemPreview({ selectedItem }: SelectedItemPreviewProps) {
  return (
    <div className="add-item-to-list-modal__selected">
      <a
        href={TmdbService.getTmdbUrl(selectedItem.tmdbId, selectedItem.mediaType)}
        target="_blank"
        rel="noopener noreferrer"
        className="add-item-to-list-modal__selected-poster-link"
        aria-label={`View ${selectedItem.title} on TMDB`}
      >
        <img
          src={TmdbService.getImageUrl(selectedItem.posterPath)}
          alt={selectedItem.title}
          className="add-item-to-list-modal__selected-poster"
        />
        <div className="add-item-to-list-modal__selected-poster-icon">
          <i className="fas fa-external-link-alt" aria-hidden="true" />
        </div>
      </a>
      <div className="add-item-to-list-modal__selected-info">
        <h3 className="add-item-to-list-modal__selected-title">
          {selectedItem.title}
        </h3>
        {selectedItem.mediaType === "movie" && selectedItem.director && (
          <p className="add-item-to-list-modal__selected-director">
            Directed by {selectedItem.director}
          </p>
        )}
        {selectedItem.mediaType === "tv" && selectedItem.creator && (
          <p className="add-item-to-list-modal__selected-director">
            Created by {selectedItem.creator}
          </p>
        )}
        {selectedItem.tagline && (
          <p className="add-item-to-list-modal__selected-tagline">
            {selectedItem.tagline}
          </p>
        )}
        <p className="add-item-to-list-modal__selected-overview">
          {selectedItem.overview || "No overview available."}
        </p>
      </div>
    </div>
  );
}


