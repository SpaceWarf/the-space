import { useState } from "react";
import type { YearInterval } from "./types";
import { getYearLabel } from "./utils";
import { Dropdown } from "./Dropdown";

/**
 * YearFilter component props
 */
type YearFilterProps = {
  /** Selected year intervals */
  yearIntervals: YearInterval[];
  /** Year intervals change handler */
  onYearIntervalsChange: (intervals: YearInterval[]) => void;
};

/**
 * YearFilter component
 * Provides year-based filtering options
 */
export function YearFilter({
  yearIntervals,
  onYearIntervalsChange,
}: YearFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleToggle = (interval: YearInterval) => {
    if (yearIntervals.includes(interval)) {
      onYearIntervalsChange(yearIntervals.filter((i) => i !== interval));
    } else {
      onYearIntervalsChange([...yearIntervals, interval]);
    }
  };

  const handleClear = () => {
    onYearIntervalsChange([]);
  };

  const getDisplayText = () => {
    if (yearIntervals.length === 0) {
      return "All Years";
    }
    if (yearIntervals.length === 1) {
      return getYearLabel(yearIntervals[0]);
    }
    return `${yearIntervals.length} selected`;
  };

  const yearOptions: YearInterval[] = [
    "before_1940",
    "1940s",
    "1950s",
    "1960s",
    "1970s",
    "1980s",
    "1990s",
    "2000s",
    "2010s",
    "2020s",
  ];

  return (
    <Dropdown
      label="Year"
      displayText={getDisplayText()}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      showClear={yearIntervals.length > 0}
      onClear={handleClear}
    >
      {yearOptions.map((interval) => (
        <label
          key={interval}
          className="filters__dropdown-option filters__dropdown-option--checkbox"
        >
          <input
            type="checkbox"
            checked={yearIntervals.includes(interval)}
            onChange={() => handleToggle(interval)}
          />
          <span>{getYearLabel(interval)}</span>
        </label>
      ))}
    </Dropdown>
  );
}

