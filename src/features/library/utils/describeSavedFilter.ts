import {
  getDecadeLabel,
  getDownloadStatusLabel,
  getLengthLabel,
  getMediaTypeLabel,
  getRatingLabel,
  getSortLabel,
} from "../../../components/filters";
import type { GroupByMode } from "../../../components/view-controls";
import type { SavedFilterSnapshot } from "../../../state/saved-filter";

/**
 * Human-readable labels for the toolbar grouping modes
 */
const GROUP_BY_LABELS: Record<GroupByMode, string> = {
  status: "By status",
  genre: "By genre",
  decade: "By decade",
  mediaType: "By type",
  none: "None",
};

/**
 * Builds a multi-line hover-tooltip description of a saved filter's
 * snapshot: one "Label: value" line per field that differs from the
 * default view state. Sort and group-by lines appear when the snapshot
 * carries them (legacy presets may omit both).
 *
 * @param snapshot The saved filter snapshot to describe
 * @param genreNamesById Optional genre id -> name lookup for readable genre lines
 * @returns Tooltip text, or a "no filters" placeholder when nothing is set
 */
export function describeSavedFilter(
  snapshot: SavedFilterSnapshot,
  genreNamesById?: ReadonlyMap<number, string>
): string {
  const lines: string[] = [];

  if (snapshot.searchQuery.trim() !== "") {
    lines.push(`Search: "${snapshot.searchQuery}"`);
  }
  if (snapshot.mediaTypeFilter !== "all") {
    lines.push(`Type: ${getMediaTypeLabel(snapshot.mediaTypeFilter)}`);
  }
  if (snapshot.lengthIntervals.length > 0) {
    lines.push(
      `Length: ${snapshot.lengthIntervals.map(getLengthLabel).join(", ")}`
    );
  }
  if (snapshot.downloadStatusFilter !== "all") {
    lines.push(`Status: ${getDownloadStatusLabel(snapshot.downloadStatusFilter)}`);
  }
  if (snapshot.director) {
    lines.push(`Director: ${snapshot.director}`);
  }
  if (snapshot.productionCompany) {
    lines.push(`Company: ${snapshot.productionCompany}`);
  }
  if (snapshot.productionCountry) {
    lines.push(`Country: ${snapshot.productionCountry}`);
  }
  if (snapshot.ratingFilter !== "all") {
    lines.push(`Min rating: ${getRatingLabel(snapshot.ratingFilter)}`);
  }
  if (snapshot.genreIds.length > 0) {
    lines.push(
      `Genres: ${snapshot.genreIds
        .map((id) => genreNamesById?.get(id) ?? `Genre ${id}`)
        .join(", ")}`
    );
  }
  if (snapshot.decade != null) {
    lines.push(`Decade: ${getDecadeLabel(snapshot.decade)}`);
  }
  if (snapshot.year != null) {
    lines.push(`Year: ${snapshot.year}`);
  }
  if (snapshot.sort) {
    lines.push(`Sort: ${getSortLabel(snapshot.sort)}`);
  }
  if (snapshot.groupBy) {
    lines.push(`Grouping: ${GROUP_BY_LABELS[snapshot.groupBy]}`);
  }

  return lines.length > 0 ? lines.join("\n") : "Default view (no filters)";
}