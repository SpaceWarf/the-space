import type { TmdbTvSeriesDetailsResponse } from "../../../../state/tmdb";

type SeasonsDisplayProps = {
  seasons: TmdbTvSeriesDetailsResponse["seasons"];
};

/**
 * SeasonsDisplay component
 * Displays seasons for TV series
 */
export function SeasonsDisplay({ seasons }: SeasonsDisplayProps) {
  if (!seasons || seasons.length === 0) {
    return null;
  }

  return (
    <div className="add-item-to-ranking-modal__seasons">
      <h4 className="add-item-to-ranking-modal__seasons-title">Seasons</h4>
      <div className="add-item-to-ranking-modal__seasons-list">
        {seasons
          .filter((season) => season.season_number !== 0) // Filter out "Specials" season
          .map((season) => (
            <label
              key={season.id}
              className="add-item-to-ranking-modal__season-option"
            >
              <input
                type="checkbox"
                checked={true} // Always checked for now
                readOnly
                aria-label={`Season ${season.season_number} with ${season.episode_count} episodes`}
              />
              <span>
                Season {season.season_number} ({season.episode_count} episodes)
              </span>
            </label>
          ))}
      </div>
    </div>
  );
}

