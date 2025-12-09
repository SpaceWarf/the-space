import { TmdbService } from "../../../../services/tmdb";
import type { TmdbEnrichedItem } from "../../../../state/tmdb";
import type {
  TmdbMovieDetailsResponse,
  TmdbTvSeriesDetailsResponse,
} from "../../../../state/tmdb";

type SelectedItemPreviewProps = {
  selectedItem: TmdbEnrichedItem;
  fullDetails: TmdbMovieDetailsResponse | TmdbTvSeriesDetailsResponse | null;
};

/**
 * SelectedItemPreview component
 * Displays the selected item's poster, title, director/creator, tagline, and overview
 */
export function SelectedItemPreview({
  selectedItem,
  fullDetails,
}: SelectedItemPreviewProps) {
  return (
    <div className="add-item-to-ranking-modal__selected">
      <a
        href={TmdbService.getTmdbUrl(selectedItem.tmdbId, selectedItem.mediaType)}
        target="_blank"
        rel="noopener noreferrer"
        className="add-item-to-ranking-modal__selected-poster-link"
        aria-label={`View ${selectedItem.title} on TMDB`}
      >
        <img
          src={TmdbService.getImageUrl(selectedItem.posterPath)}
          alt={selectedItem.title}
          className="add-item-to-ranking-modal__selected-poster"
        />
        <div className="add-item-to-ranking-modal__selected-poster-icon">
          <i className="fas fa-external-link-alt" aria-hidden="true" />
        </div>
      </a>
      <div className="add-item-to-ranking-modal__selected-info">
        <h3 className="add-item-to-ranking-modal__selected-title">
          {selectedItem.title}
        </h3>
        {fullDetails && (
          <>
            {(selectedItem.director ||
              (fullDetails as TmdbTvSeriesDetailsResponse).created_by?.[0]) && (
              <p className="add-item-to-ranking-modal__selected-director">
                {selectedItem.mediaType === "movie"
                  ? `Directed by ${selectedItem.director}`
                  : `Created by ${(fullDetails as TmdbTvSeriesDetailsResponse).created_by?.[0]?.name || "Unknown"}`}
              </p>
            )}
            {fullDetails.tagline && (
              <p className="add-item-to-ranking-modal__selected-tagline">
                {fullDetails.tagline}
              </p>
            )}
            {fullDetails.overview && (
              <p className="add-item-to-ranking-modal__selected-overview">
                {fullDetails.overview}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

