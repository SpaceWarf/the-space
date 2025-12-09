import { TmdbService } from "../../../services/tmdb";
import { formatLanguage } from "../../../utils/language";
import type { Item } from "../../../state/item";
import { formatDate, formatRuntime, formatCurrency } from "../utils";

/**
 * ItemDetails component props
 */
type ItemDetailsProps = {
  /** The item to display details for */
  item: Item;
};

/**
 * ItemDetails component
 * Displays comprehensive metadata for the item
 */
export function ItemDetails({ item }: ItemDetailsProps) {
  return (
    <div className="item-detail__details">
      <h2 className="item-detail__details-title">Details</h2>
      <div className="item-detail__details-grid">
        {/* Basic Information */}
        <div className="item-detail__details-section">
          <h3 className="item-detail__details-section-title">
            Basic Information
          </h3>
          <div className="item-detail__details-item">
            <span className="item-detail__details-label">Release Date:</span>
            <span className="item-detail__details-value">
              {formatDate(item.releaseDate)}
            </span>
          </div>
          {item.mediaType === "tv" && item.firstAirDate && (
            <div className="item-detail__details-item">
              <span className="item-detail__details-label">First Air Date:</span>
              <span className="item-detail__details-value">
                {formatDate(item.firstAirDate)}
              </span>
            </div>
          )}
          {item.mediaType === "tv" && item.lastAirDate && (
            <div className="item-detail__details-item">
              <span className="item-detail__details-label">Last Air Date:</span>
              <span className="item-detail__details-value">
                {formatDate(item.lastAirDate)}
              </span>
            </div>
          )}
          <div className="item-detail__details-item">
            <span className="item-detail__details-label">
              Original Language:
            </span>
            <span className="item-detail__details-value">
              {formatLanguage(item.originalLanguage)}
            </span>
          </div>
          {item.originalTitle && (
            <div className="item-detail__details-item">
              <span className="item-detail__details-label">Original Title:</span>
              <span className="item-detail__details-value">
                {item.originalTitle}
              </span>
            </div>
          )}
          {item.director && (
            <div className="item-detail__details-item">
              <span className="item-detail__details-label">Director:</span>
              <span className="item-detail__details-value">
                {item.director}
              </span>
            </div>
          )}
        </div>

        {/* Ratings & Popularity */}
        <div className="item-detail__details-section">
          <h3 className="item-detail__details-section-title">
            Ratings & Popularity
          </h3>
          <div className="item-detail__details-item">
            <span className="item-detail__details-label">Average Rating:</span>
            <div className="item-detail__rating-display">
              {item.voteAverage ? (
                <>
                  <span className="item-detail__rating-value">
                    {item.voteAverage.toFixed(1)}
                  </span>
                  <i className="fas fa-star" />
                </>
              ) : (
                <span className="item-detail__details-value">N/A</span>
              )}
            </div>
          </div>
          <div className="item-detail__details-item">
            <span className="item-detail__details-label">Vote Count:</span>
            <span className="item-detail__details-value">
              {item.voteCount.toLocaleString()}
            </span>
          </div>
          <div className="item-detail__details-item">
            <span className="item-detail__details-label">Popularity:</span>
            <span className="item-detail__details-value">
              {item.popularity.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Duration */}
        <div className="item-detail__details-section">
          <h3 className="item-detail__details-section-title">Duration</h3>
          {item.mediaType === "movie" && (
            <div className="item-detail__details-item">
              <span className="item-detail__details-label">Runtime:</span>
              <span className="item-detail__details-value">
                {formatRuntime(item.runtime || 0)}
              </span>
            </div>
          )}
          {item.mediaType === "tv" && (
            <>
              <div className="item-detail__details-item">
                <span className="item-detail__details-label">
                  Number of Seasons:
                </span>
                <span className="item-detail__details-value">
                  {item.numberOfSeasons || "N/A"}
                </span>
              </div>
              <div className="item-detail__details-item">
                <span className="item-detail__details-label">
                  Number of Episodes:
                </span>
                <span className="item-detail__details-value">
                  {item.numberOfEpisodes || "N/A"}
                </span>
              </div>
              {item.episodeRunTime && item.episodeRunTime.length > 0 && (
                <div className="item-detail__details-item">
                  <span className="item-detail__details-label">
                    Episode Runtime:
                  </span>
                  <span className="item-detail__details-value">
                    {item.episodeRunTime
                      .map((rt) => formatRuntime(rt))
                      .join(", ")}
                  </span>
                </div>
              )}
              {item.inProduction !== undefined && (
                <div className="item-detail__details-item">
                  <span className="item-detail__details-label">
                    In Production:
                  </span>
                  <span className="item-detail__details-value">
                    {item.inProduction ? "Yes" : "No"}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Genres */}
        {item.genres && item.genres.length > 0 && (
          <div className="item-detail__details-section">
            <h3 className="item-detail__details-section-title">Genres</h3>
            <div className="item-detail__genres">
              {item.genres.map((genre: { id: number; name: string }) => (
                <span key={genre.id} className="item-detail__genre">
                  {genre.name}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Production Company */}
        {item.productionCompany && (
          <div className="item-detail__details-section">
            <h3 className="item-detail__details-section-title">
              Production Company
            </h3>
            <div className="item-detail__details-item">
              <span className="item-detail__details-value">
                {item.productionCompany}
              </span>
            </div>
          </div>
        )}

        {/* Production Countries */}
        {item.productionCountries &&
          item.productionCountries.length > 0 && (
            <div className="item-detail__details-section">
              <h3 className="item-detail__details-section-title">
                Production Countries
              </h3>
              <div className="item-detail__metadata-list">
                {item.productionCountries.map(
                  (country: { iso_3166_1: string; name: string }) => (
                    <span
                      key={country.iso_3166_1}
                      className="item-detail__metadata-list-item"
                    >
                      {country.name}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

        {/* Financials (Movies only) */}
        {item.mediaType === "movie" &&
          (item.budget !== undefined || item.revenue !== undefined) && (
            <div className="item-detail__details-section">
              <h3 className="item-detail__details-section-title">Financials</h3>
              {item.budget !== undefined && item.budget > 0 && (
                <div className="item-detail__details-item">
                  <span className="item-detail__details-label">Budget:</span>
                  <span className="item-detail__details-value">
                    {formatCurrency(item.budget)}
                  </span>
                </div>
              )}
              {item.revenue !== undefined && item.revenue > 0 && (
                <div className="item-detail__details-item">
                  <span className="item-detail__details-label">Revenue:</span>
                  <span className="item-detail__details-value">
                    {formatCurrency(item.revenue)}
                  </span>
                </div>
              )}
            </div>
          )}

        {/* External IDs */}
        <div className="item-detail__details-section">
          <h3 className="item-detail__details-section-title">External IDs</h3>
          <div className="item-detail__external-ids">
            <div className="item-detail__details-item">
              <span className="item-detail__details-label">TMDB ID:</span>
              <a
                href={TmdbService.getTmdbUrl(item.tmdbId, item.mediaType)}
                target="_blank"
                rel="noopener noreferrer"
                className="item-detail__details-link"
              >
                {item.tmdbId}
              </a>
            </div>
            {item.mediaType === "movie" && item.imdbId && (
              <div className="item-detail__details-item">
                <span className="item-detail__details-label">IMDb ID:</span>
                <a
                  href={`https://www.imdb.com/title/${item.imdbId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="item-detail__details-link"
                >
                  {item.imdbId}
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Homepage */}
        {item.homepage && (
          <div className="item-detail__details-section">
            <h3 className="item-detail__details-section-title">Links</h3>
            <div className="item-detail__details-item">
              <a
                href={item.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="item-detail__details-link"
              >
                Official Homepage
              </a>
            </div>
          </div>
        )}

        {/* TV-specific fields */}
        {item.mediaType === "tv" &&
          item.createdBy &&
          item.createdBy.length > 0 && (
            <div className="item-detail__details-section">
              <h3 className="item-detail__details-section-title">Created By</h3>
              <div className="item-detail__metadata-list">
                {item.createdBy.map(
                  (creator: { id: number; name: string }) => (
                    <span
                      key={creator.id}
                      className="item-detail__metadata-list-item"
                    >
                      {creator.name}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

        {item.mediaType === "tv" &&
          item.networks &&
          item.networks.length > 0 && (
            <div className="item-detail__details-section">
              <h3 className="item-detail__details-section-title">Networks</h3>
              <div className="item-detail__metadata-list">
                {item.networks.map(
                  (network: { id: number; name: string }) => (
                    <span
                      key={network.id}
                      className="item-detail__metadata-list-item"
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

