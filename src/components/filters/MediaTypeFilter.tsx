import { useState } from "react";
import type { MediaTypeFilter } from "./types";
import { getMediaTypeLabel } from "./utils";
import { Dropdown } from "./Dropdown";

/**
 * MediaTypeFilter component props
 */
type MediaTypeFilterProps = {
  /** Current media type filter */
  mediaTypeFilter: MediaTypeFilter;
  /** Media type filter change handler */
  onMediaTypeChange: (filter: MediaTypeFilter) => void;
};

/**
 * MediaTypeFilter component
 * Provides media type filtering options
 */
export function MediaTypeFilter({
  mediaTypeFilter,
  onMediaTypeChange,
}: MediaTypeFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleClear = () => {
    onMediaTypeChange("all");
  };

  const mediaTypes: MediaTypeFilter[] = ["all", "movie", "tv"];

  return (
    <Dropdown
      label="Media Type"
      displayText={getMediaTypeLabel(mediaTypeFilter)}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      showClear={mediaTypeFilter !== "all"}
      onClear={handleClear}
    >
      {mediaTypes.map((filter) => (
        <button
          key={filter}
          type="button"
          className={`filters__dropdown-option ${
            mediaTypeFilter === filter
              ? "filters__dropdown-option--selected"
              : ""
          }`}
          onClick={() => {
            onMediaTypeChange(filter);
            setIsOpen(false);
          }}
        >
          {getMediaTypeLabel(filter)}
        </button>
      ))}
    </Dropdown>
  );
}

