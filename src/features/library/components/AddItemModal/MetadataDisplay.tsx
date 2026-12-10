import { useEffect, useState } from "react";
import { TmdbService } from "../../../../services/tmdb";
import { formatLanguage } from "../../../../utils/language";
import type { TmdbEnrichedItem, TmdbCastMember } from "../../../../state/tmdb";
import type {
  TmdbMovieDetailsResponse,
  TmdbTvSeriesDetailsResponse,
} from "../../../../state/tmdb";
import { formatDate, formatRuntime, formatCurrency } from "./utils";

/**
 * MetadataDisplay component props
 */
type MetadataDisplayProps = {
  /** Selected item */
  item: TmdbEnrichedItem;
  /** Full details from TMDB */
  fullDetails: TmdbMovieDetailsResponse | TmdbTvSeriesDetailsResponse | null;
};

/**
 * MetadataDisplay component
 * Displays comprehensive metadata for the selected item
 */
export function MetadataDisplay({
  item,
  fullDetails,
}: MetadataDisplayProps) {
  const [credits, setCredits] = useState<TmdbCastMember[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    TmdbService.getCredits(item.tmdbId, item.mediaType)
      .then((response) => {
        if (!cancelled) {
          setCredits(response.cast);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCredits(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [item.tmdbId, item.mediaType]);

  if (!fullDetails) {
    return null;
  }

  return (
    <div className="add-item-modal__metadata">
      {/* Hero section: genres, cast */}
      <div className="add-item-modal__metadata-hero">
        {/* Genres */}
        {item.genres && item.genres.length > 0 && (
          <div className="add-item-modal__metadata-hero-genres">
            {item.genres.map((genre: { id: number; name: string }) => (
              <span key={genre.id} className="add-item-modal__metadata-genre">
                {genre.name}
              </span>
            ))}
          </div>
        )}

        {/* Cast */}
        {credits && credits.length > 0 && (
          <div className="add-item-modal__metadata-hero-cast">
            <h5 className="add-item-modal__metadata-section-title">
              Top Billed Cast
            </h5>
            <div className="add-item-modal__cast-row">
              {credits.slice(0, 8).map((member) => (
                <div
                  key={member.credit_id}
                  className="add-item-modal__cast-member"
                  title={`${member.name}${member.character ? ` as ${member.character}` : ""}`}
                >
                  {member.profile_path ? (
                    <img
                      src={TmdbService.getImageUrl(member.profile_path, "w185")}
                      alt={member.name}
                      className="add-item-modal__cast-photo"
                      loading="lazy"
                    />
                  ) : (
                    <div className="add-item-modal__cast-photo-placeholder">
                      <i className="fas fa-user" aria-hidden="true" />
                    </div>
                  )}
                  <span className="add-item-modal__cast-name">{member.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Primary details grid */}
      <div className="add-item-modal__metadata-grid">
        {/* Basic Info */}
        <div className="add-item-modal__metadata-section">
          <h5 className="add-item-modal__metadata-section-title">
            Basic Information
          </h5>
          <div className="add-item-modal__metadata-item">
            <span className="add-item-modal__metadata-label">
              Release Date:
            </span>
            <span className="add-item-modal__metadata-value">
              {formatDate(item.releaseDate)}
            </span>
          </div>
          {item.mediaType === "tv" &&
            "first_air_date" in fullDetails && (
              <div className="add-item-modal__metadata-item">
                <span className="add-item-modal__metadata-label">
                  First Air Date:
                </span>
                <span className="add-item-modal__metadata-value">
                  {formatDate(fullDetails.first_air_date)}
                </span>
              </div>
            )}
          {item.mediaType === "tv" &&
            "last_air_date" in fullDetails &&
            fullDetails.last_air_date && (
              <div className="add-item-modal__metadata-item">
                <span className="add-item-modal__metadata-label">
                  Last Air Date:
                </span>
                <span className="add-item-modal__metadata-value">
                  {formatDate(fullDetails.last_air_date)}
                </span>
              </div>
            )}
          <div className="add-item-modal__metadata-item">
            <span className="add-item-modal__metadata-label">
              Original Language:
            </span>
            <span className="add-item-modal__metadata-value">
              {formatLanguage(item.originalLanguage)}
            </span>
          </div>
          {("original_title" in fullDetails && fullDetails.original_title) ||
            ("original_name" in fullDetails && fullDetails.original_name) ? (
            <div className="add-item-modal__metadata-item">
              <span className="add-item-modal__metadata-label">
                Original Title:
              </span>
              <span className="add-item-modal__metadata-value">
                {"original_title" in fullDetails
                  ? fullDetails.original_title
                  : fullDetails.original_name}
              </span>
            </div>
          ) : null}
          {item.director && (
            <div className="add-item-modal__metadata-item">
              <span className="add-item-modal__metadata-label">Director:</span>
              <span className="add-item-modal__metadata-value">
                {item.director}
              </span>
            </div>
          )}
        </div>

        {/* Ratings */}
        <div className="add-item-modal__metadata-section">
          <h5 className="add-item-modal__metadata-section-title">
            Ratings & Popularity
          </h5>
          <div className="add-item-modal__metadata-item">
            <span className="add-item-modal__metadata-label">
              Average Rating:
            </span>
            <div className="add-item-modal__rating-display">
              {item.voteAverage ? (
                <>
                  <span className="add-item-modal__rating-value">
                    {item.voteAverage.toFixed(1)}
                  </span>
                  <i className="fas fa-star" />
                </>
              ) : (
                <span className="add-item-modal__metadata-value">N/A</span>
              )}
            </div>
          </div>
          {"vote_count" in fullDetails && (
            <div className="add-item-modal__metadata-item">
              <span className="add-item-modal__metadata-label">
                Vote Count:
              </span>
              <span className="add-item-modal__metadata-value">
                {fullDetails.vote_count.toLocaleString()}
              </span>
            </div>
          )}
          {"popularity" in fullDetails && (
            <div className="add-item-modal__metadata-item">
              <span className="add-item-modal__metadata-label">
                Popularity:
              </span>
              <span className="add-item-modal__metadata-value">
                {fullDetails.popularity.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        {/* Runtime/Duration */}
        <div className="add-item-modal__metadata-section">
          <h5 className="add-item-modal__metadata-section-title">Duration</h5>
          {item.mediaType === "movie" && (
            <div className="add-item-modal__metadata-item">
              <span className="add-item-modal__metadata-label">Runtime:</span>
              <span className="add-item-modal__metadata-value">
                {formatRuntime(item.runtime)}
              </span>
            </div>
          )}
          {item.mediaType === "tv" && (
            <>
              <div className="add-item-modal__metadata-item">
                <span className="add-item-modal__metadata-label">
                  Number of Seasons:
                </span>
                <span className="add-item-modal__metadata-value">
                  {item.numberOfSeasons || "N/A"}
                </span>
              </div>
              <div className="add-item-modal__metadata-item">
                <span className="add-item-modal__metadata-label">
                  Number of Episodes:
                </span>
                <span className="add-item-modal__metadata-value">
                  {item.numberOfEpisodes || "N/A"}
                </span>
              </div>
              {item.episodeRunTime && item.episodeRunTime.length > 0 && (
                <div className="add-item-modal__metadata-item">
                  <span className="add-item-modal__metadata-label">
                    Episode Runtime:
                  </span>
                  <span className="add-item-modal__metadata-value">
                    {item.episodeRunTime
                      .map((rt: number) => formatRuntime(rt))
                      .join(", ")}
                  </span>
                </div>
              )}
              {"in_production" in fullDetails && (
                <div className="add-item-modal__metadata-item">
                  <span className="add-item-modal__metadata-label">
                    In Production:
                  </span>
                  <span className="add-item-modal__metadata-value">
                    {fullDetails.in_production ? "Yes" : "No"}
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Production Companies */}
        {"production_companies" in fullDetails &&
          fullDetails.production_companies &&
          fullDetails.production_companies.length > 0 && (
            <div className="add-item-modal__metadata-section">
              <h5 className="add-item-modal__metadata-section-title">
                Production Company
              </h5>
              <div className="add-item-modal__metadata-item">
                <span className="add-item-modal__metadata-value">
                  {fullDetails.production_companies[0].name}
                </span>
              </div>
            </div>
          )}

        {/* TV-specific fields */}
        {item.mediaType === "tv" &&
          "created_by" in fullDetails &&
          fullDetails.created_by &&
          fullDetails.created_by.length > 0 && (
            <div className="add-item-modal__metadata-section">
              <h5 className="add-item-modal__metadata-section-title">
                Created By
              </h5>
              <div className="add-item-modal__metadata-list">
                {fullDetails.created_by.map(
                  (creator: { id: number; name: string }) => (
                    <span
                      key={creator.id}
                      className="add-item-modal__metadata-list-item"
                    >
                      {creator.name}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

        {item.mediaType === "tv" &&
          "networks" in fullDetails &&
          fullDetails.networks &&
          fullDetails.networks.length > 0 && (
            <div className="add-item-modal__metadata-section">
              <h5 className="add-item-modal__metadata-section-title">
                Networks
              </h5>
              <div className="add-item-modal__metadata-list">
                {fullDetails.networks.map(
                  (network: { id: number; name: string }) => (
                    <span
                      key={network.id}
                      className="add-item-modal__metadata-list-item"
                    >
                      {network.name}
                    </span>
                  )
                )}
              </div>
            </div>
          )}
      </div>

      {/* Collapsible "More details" section */}
      <details className="add-item-modal__metadata-more">
        <summary className="add-item-modal__metadata-more-summary">
          <i
            className="fas fa-chevron-down add-item-modal__metadata-more-icon"
            aria-hidden="true"
          />
          More details
        </summary>
        <div className="add-item-modal__metadata-more-content">
          {/* Production Countries */}
          {"production_countries" in fullDetails &&
            fullDetails.production_countries &&
            fullDetails.production_countries.length > 0 && (
              <div className="add-item-modal__metadata-section">
                <h5 className="add-item-modal__metadata-section-title">
                  Production Countries
                </h5>
                <div className="add-item-modal__metadata-list">
                  {fullDetails.production_countries.map(
                    (country: { iso_3166_1: string; name: string }) => (
                      <span
                        key={country.iso_3166_1}
                        className="add-item-modal__metadata-list-item"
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
            "budget" in fullDetails &&
            "revenue" in fullDetails && (
              <div className="add-item-modal__metadata-section">
                <h5 className="add-item-modal__metadata-section-title">
                  Financials
                </h5>
                {fullDetails.budget > 0 && (
                  <div className="add-item-modal__metadata-item">
                    <span className="add-item-modal__metadata-label">
                      Budget:
                    </span>
                    <span className="add-item-modal__metadata-value">
                      {formatCurrency(fullDetails.budget)}
                    </span>
                  </div>
                )}
                {fullDetails.revenue > 0 && (
                  <div className="add-item-modal__metadata-item">
                    <span className="add-item-modal__metadata-label">
                      Revenue:
                    </span>
                    <span className="add-item-modal__metadata-value">
                      {formatCurrency(fullDetails.revenue)}
                    </span>
                  </div>
                )}
              </div>
            )}

          {/* External IDs */}
          <div className="add-item-modal__metadata-section">
            <h5 className="add-item-modal__metadata-section-title">
              External IDs
            </h5>
            <div className="add-item-modal__external-ids">
              <div className="add-item-modal__metadata-item">
                <span className="add-item-modal__metadata-label">TMDB ID:</span>
                <a
                  href={TmdbService.getTmdbUrl(item.tmdbId, item.mediaType)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="add-item-modal__metadata-link"
                >
                  {item.tmdbId}
                </a>
              </div>
              {item.mediaType === "movie" && item.imdbId && (
                <div className="add-item-modal__metadata-item">
                  <span className="add-item-modal__metadata-label">IMDb ID:</span>
                  <a
                    href={`https://www.imdb.com/title/${item.imdbId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="add-item-modal__metadata-link"
                  >
                    {item.imdbId}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Homepage */}
          {item.homepage && (
            <div className="add-item-modal__metadata-section">
              <h5 className="add-item-modal__metadata-section-title">Links</h5>
              <div className="add-item-modal__metadata-item">
                <a
                  href={item.homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="add-item-modal__metadata-link"
                >
                  Official Homepage
                </a>
              </div>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

