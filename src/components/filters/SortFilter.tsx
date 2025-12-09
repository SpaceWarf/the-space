import { useState } from "react";
import type { SortOption } from "./types";
import { getSortLabel } from "./utils";
import { Dropdown } from "./Dropdown";

/**
 * SortFilter component props
 */
type SortFilterProps = {
  /** Current sort option */
  sortOption: SortOption;
  /** Sort option change handler */
  onSortChange: (option: SortOption) => void;
  /** Default sort option */
  defaultSortOption?: SortOption;
};

/**
 * SortFilter component
 * Provides sorting options for items
 */
export function SortFilter({
  sortOption,
  onSortChange,
  defaultSortOption = "added_date_desc",
}: SortFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleClear = () => {
    onSortChange(defaultSortOption);
  };

  const sortOptions: SortOption[] = [
    "title_asc",
    "title_desc",
    "release_date_desc",
    "release_date_asc",
    "rating_desc",
    "rating_asc",
    "added_date_desc",
    "added_date_asc",
  ];

  return (
    <Dropdown
      label="Sort By"
      displayText={getSortLabel(sortOption)}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      showClear={sortOption !== defaultSortOption}
      onClear={handleClear}
    >
      {sortOptions.map((option) => (
        <button
          key={option}
          type="button"
          className={`filters__dropdown-option ${
            sortOption === option ? "filters__dropdown-option--selected" : ""
          }`}
          onClick={() => {
            onSortChange(option);
            setIsOpen(false);
          }}
        >
          {getSortLabel(option)}
        </button>
      ))}
    </Dropdown>
  );
}

