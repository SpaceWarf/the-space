import { useMemo } from "react";
import { usePersistedState } from "../../hooks";
import { Button } from "../button";
import { BaseModal } from "../modal";
import { buildCsv, downloadCsvFile, type ExportColumn, type ExportRow } from "./csv";
import "./export-csv.scss";

type ExportCsvModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when the modal should close (cancel, backdrop, or Escape) */
  onClose: () => void;
  /** Modal title */
  title: string;
  /** Selectable columns, in catalog order */
  columns: ExportColumn[];
  /** Rows to export (already filtered/sorted by the page) */
  rows: ExportRow[];
  /** File name handed to the browser download */
  filename: string;
  /** localStorage key persisting this view's column selection */
  storageKey: string;
};

/**
 * ExportCsvModal component
 * Column picker for the CSV export: one checkbox per column (selection
 * persisted per view), select-all/clear shortcuts, a row count, and the
 * export action. The page owns the rows — it passes exactly what the view
 * shows, so active filters flow into the file without the modal knowing
 * anything about filtering.
 */
export function ExportCsvModal({
  isOpen,
  onClose,
  title,
  columns,
  rows,
  filename,
  storageKey,
}: ExportCsvModalProps) {
  const [selectedIds, setSelectedIds] = usePersistedState<string[]>(
    storageKey,
    columns.map((column) => column.id)
  );

  /**
   * The known column ids, in catalog order. Stale ids from a previous
   * column set are filtered out wherever the selection is consumed.
   */
  const knownIds = useMemo(() => columns.map((column) => column.id), [columns]);

  /**
   * The effective selection: persisted ids that still name a known column.
   */
  const selectedSet = useMemo(
    () => new Set(selectedIds.filter((id) => knownIds.includes(id))),
    [selectedIds, knownIds]
  );

  /**
   * Toggles one column in the selection (self-cleaning: stale ids drop out).
   * @param id - The column id to toggle
   */
  const toggleColumn = (id: string): void => {
    setSelectedIds((prev) => {
      const base = prev.filter((prevId) => knownIds.includes(prevId));
      return base.includes(id)
        ? base.filter((prevId) => prevId !== id)
        : [...base, id];
    });
  };

  /**
   * Builds the CSV from the selected columns (catalog order) and downloads it.
   */
  const handleExport = (): void => {
    const selectedColumns = columns.filter((column) => selectedSet.has(column.id));
    downloadCsvFile(filename, buildCsv(rows, selectedColumns));
    onClose();
  };

  const canExport = rows.length > 0 && selectedSet.size > 0;

  const footer = (
    <>
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button
        variant="primary"
        onClick={handleExport}
        disabled={!canExport}
        icon={<i className="fas fa-download" aria-hidden="true" />}
      >
        Export CSV
      </Button>
    </>
  );

  return (
    <BaseModal isOpen={isOpen} onClose={onClose} title={title} footer={footer}>
      <div className="export-csv">
        <div className="export-csv__toolbar">
          <span className="export-csv__count" role="status">
            {rows.length} {rows.length === 1 ? "row" : "rows"} will be exported
          </span>
          <div className="export-csv__quick-actions">
            <button
              type="button"
              className="export-csv__quick-action"
              onClick={() => setSelectedIds(knownIds)}
            >
              Select all
            </button>
            <button
              type="button"
              className="export-csv__quick-action"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </button>
          </div>
        </div>

        {rows.length === 0 && (
          <p className="export-csv__hint">
            Nothing to export — no rows match the current view.
          </p>
        )}
        {selectedSet.size === 0 && rows.length > 0 && (
          <p className="export-csv__hint">Select at least one column.</p>
        )}

        <fieldset className="export-csv__columns">
          <legend className="export-csv__legend">Columns</legend>
          {columns.map((column) => (
            <label key={column.id} className="export-csv__column">
              <input
                type="checkbox"
                checked={selectedSet.has(column.id)}
                onChange={() => toggleColumn(column.id)}
              />
              <span>{column.label}</span>
            </label>
          ))}
        </fieldset>
      </div>
    </BaseModal>
  );
}