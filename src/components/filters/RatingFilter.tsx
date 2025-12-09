import { useState } from "react";
import type { RatingFilter } from "./types";
import { getRatingLabel } from "./utils";
import { Dropdown } from "./Dropdown";

/**
 * RatingFilter component props
 */
type RatingFilterProps = {
  /** Current rating filter */
  ratingFilter: RatingFilter;
  /** Rating filter change handler */
  onRatingChange: (filter: RatingFilter) => void;
};

/**
 * RatingFilter component
 * Provides rating-based filtering options
 */
export function RatingFilter({
  ratingFilter,
  onRatingChange,
}: RatingFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleClear = () => {
    onRatingChange("all");
  };

  const ratingOptions: RatingFilter[] = [
    "all",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
  ];

  return (
    <Dropdown
      label="Rating"
      displayText={
        <>
          {ratingFilter !== "all" && <i className="fas fa-star" />}
          <span>{getRatingLabel(ratingFilter)}</span>
        </>
      }
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      showClear={ratingFilter !== "all"}
      onClear={handleClear}
    >
      {ratingOptions.map((filter) => (
        <button
          key={filter}
          type="button"
          className={`filters__dropdown-option ${
            ratingFilter === filter
              ? "filters__dropdown-option--selected"
              : ""
          }`}
          onClick={() => {
            onRatingChange(filter);
            setIsOpen(false);
          }}
        >
          {filter !== "all" && <i className="fas fa-star" />}
          <span>{getRatingLabel(filter)}</span>
        </button>
      ))}
    </Dropdown>
  );
}

