import type { TmdbSeason } from "../../../../state/tmdb";

type SeasonSelectionProps = {
  /** Seasons to display */
  seasons: TmdbSeason[];
  /** Selected season numbers */
  selectedSeasons: number[];
  /** Existing seasons in the ranking */
  existingSeasons: Set<number>;
  /** Season toggle handler */
  onSeasonToggle: (seasonNumber: number) => void;
  /** Select all available seasons handler */
  onSelectAll: () => void;
  /** Deselect all seasons handler */
  onDeselectAll: () => void;
};

/**
 * SeasonSelection component
 * Displays season selection for TV shows when adding to ranking
 */
export function SeasonSelection({
  seasons,
  selectedSeasons,
  existingSeasons,
  onSeasonToggle,
  onSelectAll,
  onDeselectAll,
}: SeasonSelectionProps) {
  const availableSeasons = seasons.filter(
    (season) => !existingSeasons.has(season.season_number)
  );

  const allAvailableSelected =
    availableSeasons.length > 0 &&
    availableSeasons.every((season) =>
      selectedSeasons.includes(season.season_number)
    );

  return (
    <div className="add-item-to-ranking-modal__seasons">
      <div className="add-item-to-ranking-modal__seasons-header">
        <h4 className="add-item-to-ranking-modal__seasons-title">
          Select Seasons to Add
        </h4>
        <div className="add-item-to-ranking-modal__seasons-actions">
          <button
            type="button"
            className="add-item-to-ranking-modal__seasons-action"
            onClick={onSelectAll}
            disabled={availableSeasons.length === 0 || allAvailableSelected}
          >
            Select All Available
          </button>
          <button
            type="button"
            className="add-item-to-ranking-modal__seasons-action"
            onClick={onDeselectAll}
            disabled={selectedSeasons.length === 0}
          >
            Deselect All
          </button>
        </div>
      </div>
      <div className="add-item-to-ranking-modal__seasons-grid">
        {seasons.map((season) => {
          const isExisting = existingSeasons.has(season.season_number);
          const isSelected = selectedSeasons.includes(season.season_number);
          return (
            <label
              key={season.id}
              className={`add-item-to-ranking-modal__season-item ${
                isExisting
                  ? "add-item-to-ranking-modal__season-item--existing"
                  : ""
              } ${
                isSelected
                  ? "add-item-to-ranking-modal__season-item--selected"
                  : ""
              }`}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onSeasonToggle(season.season_number)}
                disabled={isExisting}
              />
              <div className="add-item-to-ranking-modal__season-info">
                <div className="add-item-to-ranking-modal__season-name">
                  {season.name || `Season ${season.season_number}`}
                </div>
                <div className="add-item-to-ranking-modal__season-meta">
                  <span>
                    {season.episode_count} episode
                    {season.episode_count !== 1 ? "s" : ""}
                  </span>
                  {season.air_date && (
                    <>
                      <span>•</span>
                      <span>{new Date(season.air_date).getFullYear()}</span>
                    </>
                  )}
                </div>
                {isExisting && (
                  <div className="add-item-to-ranking-modal__season-existing">
                    Already in ranking
                  </div>
                )}
              </div>
            </label>
          );
        })}
      </div>
      {selectedSeasons.length > 0 && (
        <div className="add-item-to-ranking-modal__seasons-selected">
          {selectedSeasons.length} season{selectedSeasons.length !== 1 ? "s" : ""}{" "}
          selected
        </div>
      )}
    </div>
  );
}

