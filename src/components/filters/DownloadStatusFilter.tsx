import { useState } from "react";
import type { DownloadStatusFilter } from "./types";
import { getDownloadStatusLabel } from "./utils";
import { Dropdown } from "./Dropdown";

/**
 * DownloadStatusFilter component props
 */
type DownloadStatusFilterProps = {
  /** Current download status filter */
  downloadStatusFilter: DownloadStatusFilter;
  /** Download status filter change handler */
  onDownloadStatusChange: (filter: DownloadStatusFilter) => void;
};

/**
 * DownloadStatusFilter component
 * Provides download status filtering options
 */
export function DownloadStatusFilter({
  downloadStatusFilter,
  onDownloadStatusChange,
}: DownloadStatusFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleClear = () => {
    onDownloadStatusChange("all");
  };

  const downloadStatuses: DownloadStatusFilter[] = [
    "all",
    "downloaded",
    "queued",
    "missing",
    "unreleased",
    "none",
  ];

  return (
    <Dropdown
      label="Download Status"
      displayText={getDownloadStatusLabel(downloadStatusFilter)}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      showClear={downloadStatusFilter !== "all"}
      onClear={handleClear}
    >
      {downloadStatuses.map((filter) => (
        <button
          key={filter}
          type="button"
          className={`filters__dropdown-option ${
            downloadStatusFilter === filter
              ? "filters__dropdown-option--selected"
              : ""
          }`}
          onClick={() => {
            onDownloadStatusChange(filter);
            setIsOpen(false);
          }}
        >
          {getDownloadStatusLabel(filter)}
        </button>
      ))}
    </Dropdown>
  );
}

