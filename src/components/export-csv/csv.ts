import type { TmdbGenre } from "../../state/tmdb";

/**
 * A CSV cell value. Columns produce these; null/undefined render as empty.
 */
export type CsvValue = string | number | null | undefined;

/**
 * One row of an export. Every exportable view (library items, collection
 * display items, ranking entries) is structurally assignable to this shape,
 * and the column getters read optional fields, so data a view does not
 * carry simply exports as empty cells.
 */
export interface ExportRow {
  /** 1-based rank position (ranking exports only) */
  rank?: number;
  /** TMDB identifier */
  tmdbId?: number;
  /** Display title */
  title?: string;
  /** Movie or TV series */
  mediaType?: "movie" | "tv";
  /** TMDB release / first-air date (YYYY-MM-DD or empty) */
  releaseDate?: string | null;
  /** TMDB vote average */
  voteAverage?: number | null;
  /** Genres attached to the item */
  genres?: TmdbGenre[];
  /** Movie runtime in minutes */
  runtime?: number;
  /** Typical TV episode runtimes in minutes */
  episodeRunTime?: number[];
  /** Movie director name */
  director?: string;
  /** TV show creator name */
  creator?: string;
  /** First production company name */
  productionCompany?: string;
  /** Library watch status value (to_watch / watching / watched) */
  status?: string;
  /** When the item was marked watched */
  watchedAt?: Date | null;
  /** When the document was created */
  createdAt?: Date;
  /** TV season number (TV entries only) */
  seasonNumber?: number;
}

/**
 * One selectable export column: a stable id (for persisted selections),
 * the header label, and the getter that produces each row's cell value.
 */
export interface ExportColumn {
  /** Stable id used for persisted column selections */
  id: string;
  /** Human-readable label; also the CSV header cell */
  label: string;
  /** Extracts this column's cell value from a row */
  getValue: (row: ExportRow) => CsvValue;
}

/**
 * Escapes one CSV field per RFC 4180: null/undefined become the empty
 * string; fields containing commas, quotes, or line breaks are wrapped in
 * double quotes with embedded quotes doubled.
 *
 * @param value - The raw cell value
 * @returns The escaped field text
 */
function escapeCsvField(value: CsvValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Builds the full CSV document text: a header row from the column labels
 * followed by one row per data row, columns in catalog order, CRLF line
 * endings. With no data rows the result is the header row alone.
 *
 * @param rows - The rows to export (already filtered/sorted by the caller)
 * @param columns - The selected columns, in export order
 * @returns The CSV document text (no BOM; see downloadCsvFile)
 */
export function buildCsv(rows: ExportRow[], columns: ExportColumn[]): string {
  const header = columns.map((column) => escapeCsvField(column.label));
  const body = rows.map((row) =>
    columns.map((column) => escapeCsvField(column.getValue(row)))
  );
  const lines = [header, ...body].map((fields) => fields.join(","));
  return lines.join("\r\n");
}

/**
 * Triggers a browser download of the CSV content. A UTF-8 BOM is prepended
 * so spreadsheet applications detect the encoding (titles with accents or
 * non-Latin scripts survive the round trip).
 *
 * @param filename - The download file name
 * @param content - The CSV document text (from buildCsv)
 */
export function downloadCsvFile(filename: string, content: string): void {
  const blob = new Blob(["\uFEFF", content], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/**
 * Builds a dated export file name: `the-space-<prefix>[-<entity>]-<date>.csv`,
 * where the entity name (collection or ranking name) is slugified to
 * lowercase alphanumerics and dashes.
 *
 * @param prefix - View prefix ("library", "collection", "ranking")
 * @param entityName - Optional entity name to include in the file name
 * @returns The file name to hand to downloadCsvFile
 */
export function buildExportFilename(prefix: string, entityName?: string): string {
  const date = new Date().toISOString().slice(0, 10);
  const slug = entityName
    ? entityName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
    : "";
  const parts = ["the-space", prefix];
  if (slug) {
    parts.push(slug);
  }
  parts.push(date);
  return `${parts.join("-")}.csv`;
}