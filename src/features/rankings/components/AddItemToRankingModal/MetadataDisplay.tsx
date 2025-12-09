import { TmdbService } from "../../../../services/tmdb";
import { formatLanguage } from "../../../../utils/language";
import type { TmdbEnrichedItem } from "../../../../state/tmdb";
import type {
  TmdbMovieDetailsResponse,
  TmdbTvSeriesDetailsResponse,
} from "../../../../state/tmdb";
import { formatCurrency } from "./utils";

type MetadataDisplayProps = {
  selectedItem: TmdbEnrichedItem;
  fullDetails: TmdbMovieDetailsResponse | TmdbTvSeriesDetailsResponse | null;
};

/**
 * MetadataDisplay component
 * Displays comprehensive metadata for the selected item
 */
export function MetadataDisplay({
  selectedItem,
  fullDetails,
}: MetadataDisplayProps) {
  if (!fullDetails) {
    return null;
  }

  return (
    <div className="add-item-to-ranking-modal__metadata">
      <h4 className="add-item-to-ranking-modal__metadata-title">Metadata</h4>
      <div className="add-item-to-ranking-modal__metadata-grid">
        {/* General Info */}
        <div className="add-item-to-ranking-modal__metadata-section">
          <h5 className="add-item-to-ranking-modal__metadata-section-title">
            General Info
          </h5>
          <div className="add-item-to-ranking-modal__metadata-list">
            <div className="add-item-to-ranking-modal__metadata-item">
              <span className="add-item-to-ranking-modal__metadata-label">
                Release Date
              </span>
              <span className="add-item-to-ranking-modal__metadata-value">
                {selectedItem.releaseDate || "N/A"}
              </span>
            </div>
            {selectedItem.mediaType === "movie" &&
              (fullDetails as TmdbMovieDetailsResponse).runtime && (
                <div className="add-item-to-ranking-modal__metadata-item">
                  <span className="add-item-to-ranking-modal__metadata-label">
                    Runtime
                  </span>
                  <span className="add-item-to-ranking-modal__metadata-value">
                    {(fullDetails as TmdbMovieDetailsResponse).runtime} min
                  </span>
                </div>
              )}
            {selectedItem.mediaType === "tv" &&
              (fullDetails as TmdbTvSeriesDetailsResponse).episode_run_time &&
              (fullDetails as TmdbTvSeriesDetailsResponse).episode_run_time.length >
                0 && (
                <div className="add-item-to-ranking-modal__metadata-item">
                  <span className="add-item-to-ranking-modal__metadata-label">
                    Avg. Episode Runtime
                  </span>
                  <span className="add-item-to-ranking-modal__metadata-value">
                    {(fullDetails as TmdbTvSeriesDetailsResponse)
                      .episode_run_time[0]}{" "}
                    min
                  </span>
                </div>
              )}
            <div className="add-item-to-ranking-modal__metadata-item">
              <span className="add-item-to-ranking-modal__metadata-label">
                Language
              </span>
              <span className="add-item-to-ranking-modal__metadata-value">
                {formatLanguage(selectedItem.originalLanguage)}
              </span>
            </div>
            {selectedItem.director && (
              <div className="add-item-to-ranking-modal__metadata-item">
                <span className="add-item-to-ranking-modal__metadata-label">
                  Director
                </span>
                <span className="add-item-to-ranking-modal__metadata-value">
                  {selectedItem.director}
                </span>
              </div>
            )}
            {selectedItem.creator && (
              <div className="add-item-to-ranking-modal__metadata-item">
                <span className="add-item-to-ranking-modal__metadata-label">
                  Creator
                </span>
                <span className="add-item-to-ranking-modal__metadata-value">
                  {selectedItem.creator}
                </span>
              </div>
            )}
            {selectedItem.productionCompany && (
              <div className="add-item-to-ranking-modal__metadata-item">
                <span className="add-item-to-ranking-modal__metadata-label">
                  Production Company
                </span>
                <span className="add-item-to-ranking-modal__metadata-value">
                  {selectedItem.productionCompany}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Ratings & Votes */}
        <div className="add-item-to-ranking-modal__metadata-section">
          <h5 className="add-item-to-ranking-modal__metadata-section-title">
            Ratings & Votes
          </h5>
          <div className="add-item-to-ranking-modal__metadata-list">
            <div className="add-item-to-ranking-modal__metadata-item">
              <span className="add-item-to-ranking-modal__metadata-label">
                TMDB Rating
              </span>
              <div className="add-item-to-ranking-modal__rating-display">
                <i className="fas fa-star" aria-hidden="true" />
                <span className="add-item-to-ranking-modal__rating-value">
                  {selectedItem.voteAverage?.toFixed(1) || "N/A"}
                </span>
                <span className="add-item-to-ranking-modal__metadata-value">
                  ({selectedItem.voteCount} votes)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Genres */}
        {selectedItem.genres && selectedItem.genres.length > 0 && (
          <div className="add-item-to-ranking-modal__metadata-section">
            <h5 className="add-item-to-ranking-modal__metadata-section-title">
              Genres
            </h5>
            <div className="add-item-to-ranking-modal__metadata-genres">
              {selectedItem.genres.map((genre) => (
                <span
                  key={genre.id}
                  className="add-item-to-ranking-modal__metadata-genre"
                >
                  {genre.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* External IDs */}
        <div className="add-item-to-ranking-modal__metadata-section">
          <h5 className="add-item-to-ranking-modal__metadata-section-title">
            External IDs
          </h5>
          <div className="add-item-to-ranking-modal__external-ids">
            {selectedItem.imdbId && (
              <div className="add-item-to-ranking-modal__metadata-item">
                <span className="add-item-to-ranking-modal__metadata-label">
                  IMDb ID
                </span>
                <a
                  href={`https://www.imdb.com/title/${selectedItem.imdbId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="add-item-to-ranking-modal__metadata-link"
                >
                  {selectedItem.imdbId}
                </a>
              </div>
            )}
            <div className="add-item-to-ranking-modal__metadata-item">
              <span className="add-item-to-ranking-modal__metadata-label">
                TMDB ID
              </span>
              <a
                href={TmdbService.getTmdbUrl(
                  selectedItem.tmdbId,
                  selectedItem.mediaType
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="add-item-to-ranking-modal__metadata-link"
              >
                {selectedItem.tmdbId}
              </a>
            </div>
          </div>
        </div>

        {/* Budget & Revenue (Movies only) */}
        {selectedItem.mediaType === "movie" &&
          ((fullDetails as TmdbMovieDetailsResponse).budget > 0 ||
            (fullDetails as TmdbMovieDetailsResponse).revenue > 0) && (
            <div className="add-item-to-ranking-modal__metadata-section">
              <h5 className="add-item-to-ranking-modal__metadata-section-title">
                Financials
              </h5>
              <div className="add-item-to-ranking-modal__metadata-list">
                {(fullDetails as TmdbMovieDetailsResponse).budget > 0 && (
                  <div className="add-item-to-ranking-modal__metadata-item">
                    <span className="add-item-to-ranking-modal__metadata-label">
                      Budget
                    </span>
                    <span className="add-item-to-ranking-modal__metadata-value">
                      {formatCurrency(
                        (fullDetails as TmdbMovieDetailsResponse).budget
                      )}
                    </span>
                  </div>
                )}
                {(fullDetails as TmdbMovieDetailsResponse).revenue > 0 && (
                  <div className="add-item-to-ranking-modal__metadata-item">
                    <span className="add-item-to-ranking-modal__metadata-label">
                      Revenue
                    </span>
                    <span className="add-item-to-ranking-modal__metadata-value">
                      {formatCurrency(
                        (fullDetails as TmdbMovieDetailsResponse).revenue
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}

