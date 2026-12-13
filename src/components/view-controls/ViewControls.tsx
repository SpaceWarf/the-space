import { SortMenu, type SortOption } from "../sort-menu";
import { GROUP_BY_MODES } from "./groupBy";
import type { GroupByMode } from "./groupBy";

/**
 * Toolbar labels for the group-by modes. Kept short so the dropdown trigger
 * stays compact on narrow viewports.
 */
const GROUP_BY_LABELS: Record<GroupByMode, string> = {
  status: "Status",
  genre: "Genre",
  decade: "Decade",
  mediaType: "Type",
  none: "None",
};

/**
 * The dropdown options, in toolbar order (same order as GROUP_BY_MODES).
 */
const GROUP_BY_OPTIONS: SortOption<GroupByMode>[] = GROUP_BY_MODES.map(
  (mode) => ({ id: mode, label: GROUP_BY_LABELS[mode] })
);

type ViewControlsProps = {
  /** Current group-by mode */
  groupBy: GroupByMode;
  /** Invoked when the group-by mode changes */
  onGroupByChange: (mode: GroupByMode) => void;
};

/**
 * ViewControls component
 * A browse-surface group-by control. Renders the shared SortMenu dropdown
 * (labelled "Group"): with five modes the segmented control had grown too
 * wide, so the group toggle became a dropdown at the user's request
 * (Dec 2026, superseding 013's "every mode one tap away" decision). The
 * props are unchanged, so every browse surface (Library, collection detail)
 * picked up the dropdown without further edits.
 */
export function ViewControls({ groupBy, onGroupByChange }: ViewControlsProps) {
  return (
    <SortMenu
      options={GROUP_BY_OPTIONS}
      value={groupBy}
      onChange={onGroupByChange}
      label="Group"
    />
  );
}