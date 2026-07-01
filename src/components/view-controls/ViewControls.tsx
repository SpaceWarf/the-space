import "./view-controls.scss";

/** How items are grouped. */
export type GroupByMode = "status" | "none";

type ViewControlsProps = {
  /** Current group-by mode */
  groupBy: GroupByMode;
  /** Invoked when the group-by mode changes */
  onGroupByChange: (mode: GroupByMode) => void;
};

/**
 * ViewControls component
 * A segmented toggle for browse surfaces controlling how items are grouped
 * (by status or ungrouped).
 */
export function ViewControls({ groupBy, onGroupByChange }: ViewControlsProps) {
  return (
    <div className="view-controls">
      <div
        className="view-controls__group"
        role="group"
        aria-label="Group items by"
      >
        <span className="view-controls__label">Group</span>
        <div className="view-controls__segments">
          <button
            type="button"
            className={`view-controls__segment ${
              groupBy === "status" ? "view-controls__segment--active" : ""
            }`}
            onClick={() => onGroupByChange("status")}
            aria-pressed={groupBy === "status"}
          >
            Status
          </button>
          <button
            type="button"
            className={`view-controls__segment ${
              groupBy === "none" ? "view-controls__segment--active" : ""
            }`}
            onClick={() => onGroupByChange("none")}
            aria-pressed={groupBy === "none"}
          >
            None
          </button>
        </div>
      </div>
    </div>
  );
}
