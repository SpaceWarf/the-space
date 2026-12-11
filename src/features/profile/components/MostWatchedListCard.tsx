import type { RankedEntry } from "../hooks/useLibraryStats";
import "../styles/most-watched-list-card.scss";

/**
 * MostWatchedListCard props
 */
type MostWatchedListCardProps = {
  /** Card heading */
  title: string;
  /** Ranked entries, highest value first */
  entries: RankedEntry[];
  /** Formats the trailing value label (e.g. "3 items" or "8.2") */
  formatValue: (value: number) => string;
  /** Called with the entry name when a row is clicked; omit for static rows */
  onSelect?: (name: string) => void;
  /** Tooltip/title for clickable rows */
  rowTitle?: (name: string) => string;
  /** Empty-state heading */
  emptyTitle: string;
  /** Empty-state description */
  emptyDescription: string;
  /** Optional empty-state call-to-action link */
  emptyAction?: { label: string; href: string };
};

/**
 * Generic ranked-list card used by the stats tab (directors, genres, companies,
 * decades, countries, top rated). Each row shows a rank badge, the name, a
 * proportional share bar, and the value label.
 */
export function MostWatchedListCard({
  title,
  entries,
  formatValue,
  onSelect,
  rowTitle,
  emptyTitle,
  emptyDescription,
  emptyAction,
}: MostWatchedListCardProps) {
  const maxValue = entries.reduce(
    (max, entry) => Math.max(max, entry.value),
    0
  );

  return (
    <div className="most-watched-list-card">
      <div className="most-watched-list-card__card">
        <h2 className="most-watched-list-card__title">{title}</h2>

        {entries.length === 0 ? (
          <div className="most-watched-list-card__empty">
            <p className="most-watched-list-card__empty-title">{emptyTitle}</p>
            <p className="most-watched-list-card__empty-description">
              {emptyDescription}
            </p>
            {emptyAction && (
              <a
                href={emptyAction.href}
                className="most-watched-list-card__empty-action btn-secondary"
              >
                {emptyAction.label}
              </a>
            )}
          </div>
        ) : (
          <div className="most-watched-list-card__list">
            {entries.map((entry, index) => {
              const sharePercent =
                maxValue > 0 ? (entry.value / maxValue) * 100 : 0;
              const content = (
                <>
                  <div
                    className="most-watched-list-card__share"
                    aria-hidden="true"
                  >
                    <div
                      className="most-watched-list-card__share-fill"
                      style={{ width: `${sharePercent}%` }}
                    />
                  </div>
                  <div className="most-watched-list-card__rank">
                    {index + 1}
                  </div>
                  <div className="most-watched-list-card__content">
                    <div className="most-watched-list-card__name">
                      {entry.name}
                    </div>
                  </div>
                  <div className="most-watched-list-card__value">
                    {formatValue(entry.value)}
                  </div>
                </>
              );

              if (onSelect) {
                return (
                  <button
                    key={`${entry.name}-${index}`}
                    type="button"
                    className="most-watched-list-card__row most-watched-list-card__row--clickable"
                    onClick={() => onSelect(entry.name)}
                    title={rowTitle ? rowTitle(entry.name) : undefined}
                  >
                    {content}
                  </button>
                );
              }
              return (
                <div
                  key={`${entry.name}-${index}`}
                  className="most-watched-list-card__row"
                >
                  {content}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
