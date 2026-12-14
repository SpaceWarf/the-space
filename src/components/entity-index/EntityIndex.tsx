import type { ReactNode } from "react";
import { Button } from "../button";
import "./entity-index.scss";

type EntityIndexProps<T> = {
  /** Page title (e.g. "Collections") */
  title: string;
  /** Placeholder for the search input */
  searchPlaceholder: string;
  /** Accessible label for the search input */
  searchAriaLabel: string;
  /** Current search query */
  searchQuery: string;
  /** Invoked when the search query changes */
  onSearchChange: (value: string) => void;
  /** Label for the primary create button */
  createLabel: string;
  /** Accessible label for the create button */
  createAriaLabel: string;
  /** Invoked when the create button is clicked */
  onCreate: () => void;
  /** Items to render in the grid */
  items: T[];
  /**
   * Key that forces the card grid to remount when it changes (e.g. the sort
   * mode). Without it, React moves the keyed card nodes on reorder, which
   * restarts their entrance animations inconsistently — only the moved cards
   * animate. Remounting replays the staggered entrance in the new order.
   */
  gridKey?: string;
  /** Renders a single card for an item */
  renderCard: (item: T) => ReactNode;
  /** Content shown when there are no items (search-aware empty state) */
  emptyState: ReactNode;
  /** Optional segmented control / sub-nav rendered under the header */
  tabs?: ReactNode;
  /** Optional toolbar (sort, density, etc.) rendered under the tabs */
  toolbar?: ReactNode;
};

/**
 * EntityIndex component
 * Shared index-page scaffold for Collections and Rankings: a header with a
 * title, search field, and create button, followed by a responsive card grid
 * or a caller-provided empty state.
 */
export function EntityIndex<T>({
  title,
  searchPlaceholder,
  searchAriaLabel,
  searchQuery,
  onSearchChange,
  createLabel,
  createAriaLabel,
  onCreate,
  items,
  gridKey,
  renderCard,
  emptyState,
  tabs,
  toolbar,
}: EntityIndexProps<T>) {
  return (
    <div className="entity-index">
      <div className="entity-index__header">
        <h1 className="entity-index__title">{title}</h1>
        <div className="entity-index__header-actions">
          <div className="entity-index__search">
            <i
              className="fas fa-search entity-index__search-icon"
              aria-hidden="true"
            />
            <input
              type="text"
              className="entity-index__search-input"
              placeholder={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label={searchAriaLabel}
            />
            {searchQuery && (
              <button
                type="button"
                className="entity-index__search-clear"
                onClick={() => onSearchChange("")}
                aria-label="Clear search"
              >
                <i className="fas fa-times" aria-hidden="true" />
              </button>
            )}
          </div>
          <Button
            variant="primary"
            onClick={onCreate}
            icon={<i className="fas fa-plus" />}
            aria-label={createAriaLabel}
          >
            {createLabel}
          </Button>
        </div>
      </div>

      {tabs && (
        <div className="entity-index__tabs-row">
          <div className="entity-index__tabs">{tabs}</div>
          {toolbar && <div className="entity-index__toolbar">{toolbar}</div>}
        </div>
      )}

      {!tabs && toolbar && (
        <div className="entity-index__toolbar">{toolbar}</div>
      )}

      {items.length > 0 ? (
        // The gridKey remounts the grid when the sort changes, so the staggered
        // entrance replays cleanly in the new order (moved keyed nodes would
        // restart their animations inconsistently otherwise).
        <div className="entity-index__grid" key={gridKey}>
          {items.map(renderCard)}
        </div>
      ) : (
        emptyState
      )}
    </div>
  );
}
