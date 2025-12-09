import { TmdbService } from "../../../../services/tmdb";
import { formatLanguage } from "../../../../utils/language";
import type { TmdbEnrichedItem } from "../../../../state/tmdb";
import type {
  TmdbMovieDetailsResponse,
  TmdbTvSeriesDetailsResponse,
} from "../../../../state/tmdb";
import { formatDate, formatRuntime, formatCurrency } from "./utils";

type MetadataDisplayProps = {
  selectedItem: TmdbEnrichedItem;
  fullDetails: TmdbMovieDetailsResponse | TmdbTvSeriesDetailsResponse | null;
};

/**
 * MetadataDisplay component
 * Displays comprehensive metadata for the selected item
 */
export function MetadataDisplay({ selectedItem, fullDetails }: MetadataDisplayProps) {
  if (!fullDetails) {
    return null;
  }

  return (
    <div className="add-item-to-list-modal__metadata">
      <h4 className="add-item-to-list-modal__metadata-title">Details</h4>
      <div className="add-item-to-list-modal__metadata-grid">
        {/* Basic Info */}
        <div className="add-item-to-list-modal__metadata-section">
          <h5 className="add-item-to-list-modal__metadata-section-title">
            Basic Information
          </h5>
          <div className="add-item-to-list-modal__metadata-item">
            <span className="add-item-to-list-modal__metadata-label">
              Release Date:
            </span>
            <span className="add-item-to-list-modal__metadata-value">
              {formatDate(selectedItem.releaseDate)}
            </span>
          </div>
          {selectedItem.mediaType === "tv" &&
            "first_air_date" in fullDetails && (
              <div className="add-item-to-list-modal__metadata-item">
                <span className="add-item-to-list-modal__metadata-label">
                  First Air Date:
                </span>
                <span className="add-item-to-list-modal__metadata-value">
                  {formatDate(fullDetails.first_air_date)}
                </span>
              </div>
            )}
          {selectedItem.mediaType === "tv" &&
            "last_air_date" in fullDetails &&
            fullDetails.last_air_date && (
              <div className="add-item-to-list-modal__metadata-item">
                <span className="add-item-to-list-modal__metadata-label">
                  Last Air Date:
                </span>
                <span className="add-item-to-list-modal__metadata-value">
                  {formatDate(fullDetails.last_air_date)}
                </span>
              </div>
            )}
          <div className="add-item-to-list-modal__metadata-item">
            <span className="add-item-to-list-modal__metadata-label">
              Original Language:
            </span>
            <span className="add-item-to-list-modal__metadata-value">
              {formatLanguage(selectedItem.originalLanguage)}
            </span>
          </div>
          {("original_title" in fullDetails && fullDetails.original_title) ||
          ("original_name" in fullDetails && fullDetails.original_name) ? (
            <div className="add-item-to-list-modal__metadata-item">
              <span className="add-item-to-list-modal__metadata-label">
                Original Title:
              </span>
              <span className="add-item-to-list-modal__metadata-value">
                {"original_title" in fullDetails
                  ? fullDetails.original_title
                  : fullDetails.original_name}
              </span>
            </div>
          ) : null}
          {selectedItem.director && (
            <div className="add-item-to-list-modal__metadata-item">
              <span className="add-item-to-list-modal__metadata-label">Director:</span>
              <span className="add-item-to-list-modal__metadata-value">
                {selectedItem.director}
              </span>
            </div>
          )}
        </div>

        {/* Ratings */}
        <div className="add-item-to-list-modal__metadata-section">
          <h5 className="add-item-to-list-modal__metadata-section-title">
            Ratings & Popularity
          </h5>
          <div className="add-item-to-list-modal__metadata-item">
            <span className="add-item-to-list-modal__metadata-label">
              Average Rating:
            </span>
            <div className="add-item-to-list-modal__rating-display">
              {selectedItem.voteAverage ? (
                <>
                  <span className="add-item-to-list-modal__rating-value">
                    {selectedItem.voteAverage.toFixed(1)}
                  </span>
                  <i className="fas fa-star" aria-hidden="true" />
                </>
              ) : (
                <span className="add-item-to-list-modal__metadata-value">N/A</span>
              )}
            </div>
          </div>
          {"vote_count" in fullDetails && (
            <div className="add-item-to-list-modal__metadata-item">
              <span className="add-item-to-list-modal__metadata-label">
                Vote Count:
              </span>
              <span className="add-item-to-list-modal__metadata-value">
                {fullDetails.vote_count.toLocaleString()}
              </span>
            </div>
          )}
          {"popularity" in fullDetails && (
            <div className="add-item-to-list-modal__metadata-item">
              <span className="add-item-to-list-modal__metadata-label">
                Popularity:
              </span>
              <span className="add-item-to-list-modal__metadata-value">
                {fullDetails.popularity.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Runtime/Duration */}
        <div className="add-item-to-list-modal__metadata-section">
          <h5 className="add-item-to-list-modal__metadata-section-title">Duration</h5>
          {selectedItem.mediaType === "movie" && (
            <div className="add-item-to-list-modal__metadata-item">
              <span className="add-item-to-list-modal__metadata-label">Runtime:</span>
              <span className="add-item-to-list-modal__metadata-value">
                {formatRuntime(selectedItem.runtime)}
              </span>
            </div>
          )}
          {selectedItem.mediaType === "tv" && (
            <>
              <div className="add-item-to-list-modal__metadata-item">
                <span className="add-item-to-list-modal__metadata-label">
                  Number of Seasons:
                </span>
                <span className="add-item-to-list-modal__metadata-value">
                  {selectedItem.numberOfSeasons || "N/A"}
                </span>
              </div>
              <div className="add-item-to-list-modal__metadata-item">
                <span className="add-item-to-list-modal__metadata-label">
                  Number of Episodes:
                </span>
                <span className="add-item-to-list-modal__metadata-value">
                  {selectedItem.numberOfEpisodes || "N/A"}
                </span>
              </div>
              {selectedItem.episodeRunTime && selectedItem.episodeRunTime.length > 0 && (
                <div className="add-item-to-list-modal__metadata-item">
                  <span className="add-item-to-list-modal__metadata-label">
                    Episode Runtime:
                  </span>
                  <span className="add-item-to-list-modal__metadata-value">
                    {selectedItem.episodeRunTime
                      .map((rt: number) => formatRuntime(rt))
                      .join(", ")}
                  </span>
                </div>
              )}
              {"in_production" in fullDetails && (
                <div className="add-item-to-list-modal__metadata-item">
                  <span className="add-item-to-list-modal__metadata-label">
                    In Production:
                  </span>
                  <span className="add-item-to-list-modal__metadata-value">
                    {fullDetails.in_production ? "Yes" : "No"}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Genres */}
        {selectedItem.genres && selectedItem.genres.length > 0 && (
          <div className="add-item-to-list-modal__metadata-section">
            <h5 className="add-item-to-list-modal__metadata-section-title">Genres</h5>
            <div className="add-item-to-list-modal__metadata-genres">
              {selectedItem.genres.map((genre: { id: number; name: string }) => (
                <span
                  key={genre.id}
                  className="add-item-to-list-modal__metadata-genre"
                >
                  {genre.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Production Companies */}
        {"production_companies" in fullDetails &&
          fullDetails.production_companies &&
          fullDetails.production_companies.length > 0 && (
            <div className="add-item-to-list-modal__metadata-section">
              <h5 className="add-item-to-list-modal__metadata-section-title">
                Production Company
              </h5>
              <div className="add-item-to-list-modal__metadata-item">
                <span className="add-item-to-list-modal__metadata-value">
                  {fullDetails.production_companies[0].name}
                </span>
              </div>
            </div>
          )}

        {/* Production Countries */}
        {"production_countries" in fullDetails &&
          fullDetails.production_countries &&
          fullDetails.production_countries.length > 0 && (
            <div className="add-item-to-list-modal__metadata-section">
              <h5 className="add-item-to-list-modal__metadata-section-title">
                Production Countries
              </h5>
              <div className="add-item-to-list-modal__metadata-list">
                {fullDetails.production_countries.map(
                  (country: { iso_3166_1: string; name: string }) => (
                    <span
                      key={country.iso_3166_1}
                      className="add-item-to-list-modal__metadata-list-item"
                    >
                      {country.name}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

        {/* Financials (Movies only) */}
        {selectedItem.mediaType === "movie" &&
          "budget" in fullDetails &&
          "revenue" in fullDetails && (
            <div className="add-item-to-list-modal__metadata-section">
              <h5 className="add-item-to-list-modal__metadata-section-title">
                Financials
              </h5>
              {fullDetails.budget > 0 && (
                <div className="add-item-to-list-modal__metadata-item">
                  <span className="add-item-to-list-modal__metadata-label">
                    Budget:
                  </span>
                  <span className="add-item-to-list-modal__metadata-value">
                    {formatCurrency(fullDetails.budget)}
                  </span>
                </div>
              )}
              {fullDetails.revenue > 0 && (
                <div className="add-item-to-list-modal__metadata-item">
                  <span className="add-item-to-list-modal__metadata-label">
                    Revenue:
                  </span>
                  <span className="add-item-to-list-modal__metadata-value">
                    {formatCurrency(fullDetails.revenue)}
                  </span>
                </div>
              )}
            </div>
          )}

        {/* External IDs */}
        <div className="add-item-to-list-modal__metadata-section">
          <h5 className="add-item-to-list-modal__metadata-section-title">
            External IDs
          </h5>
          <div className="add-item-to-list-modal__external-ids">
            <div className="add-item-to-list-modal__metadata-item">
              <span className="add-item-to-list-modal__metadata-label">TMDB ID:</span>
              <a
                href={TmdbService.getTmdbUrl(selectedItem.tmdbId, selectedItem.mediaType)}
                target="_blank"
                rel="noopener noreferrer"
                className="add-item-to-list-modal__metadata-link"
              >
                {selectedItem.tmdbId}
              </a>
            </div>
            {selectedItem.mediaType === "movie" && selectedItem.imdbId && (
              <div className="add-item-to-list-modal__metadata-item">
                <span className="add-item-to-list-modal__metadata-label">IMDb ID:</span>
                <a
                  href={`https://www.imdb.com/title/${selectedItem.imdbId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="add-item-to-list-modal__metadata-link"
                >
                  {selectedItem.imdbId}
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Homepage */}
        {selectedItem.homepage && (
          <div className="add-item-to-list-modal__metadata-section">
            <h5 className="add-item-to-list-modal__metadata-section-title">Links</h5>
            <div className="add-item-to-list-modal__metadata-item">
              <a
                href={selectedItem.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="add-item-to-list-modal__metadata-link"
              >
                Official Homepage
              </a>
            </div>
          </div>
        )}

        {/* TV-specific fields */}
        {selectedItem.mediaType === "tv" &&
          "created_by" in fullDetails &&
          fullDetails.created_by &&
          fullDetails.created_by.length > 0 && (
            <div className="add-item-to-list-modal__metadata-section">
              <h5 className="add-item-to-list-modal__metadata-section-title">
                Created By
              </h5>
              <div className="add-item-to-list-modal__metadata-list">
                {fullDetails.created_by.map(
                  (creator: { id: number; name: string }) => (
                    <span
                      key={creator.id}
                      className="add-item-to-list-modal__metadata-list-item"
                    >
                      {creator.name}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

        {selectedItem.mediaType === "tv" &&
          "networks" in fullDetails &&
          fullDetails.networks &&
          fullDetails.networks.length > 0 && (
            <div className="add-item-to-list-modal__metadata-section">
              <h5 className="add-item-to-list-modal__metadata-section-title">
                Networks
              </h5>
              <div className="add-item-to-list-modal__metadata-list">
                {fullDetails.networks.map(
                  (network: { id: number; name: string }) => (
                    <span
                      key={network.id}
                      className="add-item-to-list-modal__metadata-list-item"
                    >
                      {network.name}
                    </span>
                  )
                )}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}


