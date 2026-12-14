import type { ExportColumn, ExportRow } from "./csv";

/**
 * Human-readable labels for the library watch-status values. Ranking rows
 * carry a constant "to_watch" status but the ranking catalog omits Status,
 * so this map only feeds the item catalog.
 */
const STATUS_LABELS: Record<string, string> = {
  to_watch: "To watch",
  watching: "Watching",
  watched: "Watched",
};

/**
 * Reads the release year off a TMDB date string (YYYY-MM-DD...). TMDB dates
 * are ISO-formatted, so the first four characters are the year; an absent or
 * empty date yields an empty cell.
 *
 * @param row - The export row
 * @returns The year string, or empty
 */
function releaseYear(row: ExportRow): string {
  return row.releaseDate ? row.releaseDate.slice(0, 4) : "";
}

/**
 * Reads the runtime for a row: movies use `runtime`, TV series use the first
 * typical episode runtime (the same resolution the filter model applies).
 *
 * @param row - The export row
 * @returns The runtime in minutes, or empty
 */
function runtimeMinutes(row: ExportRow): number | null {
  if (row.mediaType === "tv") {
    return row.episodeRunTime?.[0] ?? null;
  }
  return row.runtime ?? null;
}

/**
 * Formats a Date as a YYYY-MM-DD cell value (UTC, matching the ISO strings
 * the app already stores), or empty when absent.
 *
 * @param date - The date to format
 * @returns The ISO date string, or empty
 */
function isoDate(date: Date | null | undefined): string {
  return date ? date.toISOString().slice(0, 10) : "";
}

// ---------------------------------------------------------------------------
// Shared column definitions (composed into both catalogs below)
// ---------------------------------------------------------------------------

const titleColumn: ExportColumn = {
  id: "title",
  label: "Title",
  getValue: (row) => row.title ?? "",
};

const typeColumn: ExportColumn = {
  id: "mediaType",
  label: "Type",
  getValue: (row) =>
    row.mediaType === "tv" ? "TV" : row.mediaType === "movie" ? "Movie" : "",
};

const releaseDateColumn: ExportColumn = {
  id: "releaseDate",
  label: "Release date",
  getValue: (row) => row.releaseDate ?? "",
};

const yearColumn: ExportColumn = {
  id: "year",
  label: "Year",
  getValue: releaseYear,
};

const ratingColumn: ExportColumn = {
  id: "voteAverage",
  label: "Rating",
  getValue: (row) => row.voteAverage ?? "",
};

const genresColumn: ExportColumn = {
  id: "genres",
  label: "Genres",
  getValue: (row) => (row.genres ?? []).map((genre) => genre.name).join(", "),
};

const runtimeColumn: ExportColumn = {
  id: "runtime",
  label: "Runtime (min)",
  getValue: runtimeMinutes,
};

const seasonColumn: ExportColumn = {
  id: "seasonNumber",
  label: "Season",
  getValue: (row) => row.seasonNumber ?? "",
};

const tmdbIdColumn: ExportColumn = {
  id: "tmdbId",
  label: "TMDB ID",
  getValue: (row) => row.tmdbId ?? "",
};

const rankColumn: ExportColumn = {
  id: "rank",
  label: "Rank",
  getValue: (row) => row.rank ?? "",
};

const directorCreatorColumn: ExportColumn = {
  id: "directorCreator",
  label: "Director / Creator",
  getValue: (row) => row.director ?? row.creator ?? "",
};

const productionCompanyColumn: ExportColumn = {
  id: "productionCompany",
  label: "Production company",
  getValue: (row) => row.productionCompany ?? "",
};

const statusColumn: ExportColumn = {
  id: "status",
  label: "Status",
  getValue: (row) =>
    row.status !== undefined ? STATUS_LABELS[row.status] ?? row.status : "",
};

const watchedDateColumn: ExportColumn = {
  id: "watchedAt",
  label: "Watched date",
  getValue: (row) => isoDate(row.watchedAt),
};

const addedDateColumn: ExportColumn = {
  id: "createdAt",
  label: "Added date",
  getValue: (row) => isoDate(row.createdAt),
};

/**
 * Columns offered by the Library and Collection detail exports. Collection
 * rows are library items where one exists and metadata-derived display items
 * otherwise; fields a display item does not carry export as empty cells.
 */
export const ITEM_EXPORT_COLUMNS: ExportColumn[] = [
  titleColumn,
  typeColumn,
  releaseDateColumn,
  yearColumn,
  ratingColumn,
  genresColumn,
  runtimeColumn,
  directorCreatorColumn,
  productionCompanyColumn,
  seasonColumn,
  statusColumn,
  watchedDateColumn,
  addedDateColumn,
  tmdbIdColumn,
];

/**
 * Columns offered by the Ranking detail export. Rank leads; the ranking's
 * minimal metadata carries no Status, Watched date, Added date, or
 * Production company, so those columns are not offered here.
 */
export const RANKING_EXPORT_COLUMNS: ExportColumn[] = [
  rankColumn,
  titleColumn,
  typeColumn,
  releaseDateColumn,
  yearColumn,
  ratingColumn,
  genresColumn,
  runtimeColumn,
  seasonColumn,
  tmdbIdColumn,
];