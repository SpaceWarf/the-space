import { useState } from "react";
import type { LengthInterval } from "./types";
import { getLengthLabel } from "./utils";
import { Dropdown } from "./Dropdown";

/**
 * LengthFilter component props
 */
type LengthFilterProps = {
  /** Selected length intervals */
  lengthIntervals: LengthInterval[];
  /** Length intervals change handler */
  onLengthIntervalsChange: (intervals: LengthInterval[]) => void;
};

/**
 * LengthFilter component
 * Provides length-based filtering options
 */
export function LengthFilter({
  lengthIntervals,
  onLengthIntervalsChange,
}: LengthFilterProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleToggle = (interval: LengthInterval) => {
    if (lengthIntervals.includes(interval)) {
      onLengthIntervalsChange(
        lengthIntervals.filter((i) => i !== interval)
      );
    } else {
      onLengthIntervalsChange([...lengthIntervals, interval]);
    }
  };

  const handleClear = () => {
    onLengthIntervalsChange([]);
  };

  const getDisplayText = () => {
    if (lengthIntervals.length === 0) {
      return "All Lengths";
    }
    if (lengthIntervals.length === 1) {
      return getLengthLabel(lengthIntervals[0]);
    }
    return `${lengthIntervals.length} selected`;
  };

  const lengthOptions: LengthInterval[] = [
    "less_than_60",
    "60_90",
    "90_120",
    "more_than_120",
  ];

  return (
    <Dropdown
      label="Length"
      displayText={getDisplayText()}
      isOpen={isOpen}
      onToggle={() => setIsOpen(!isOpen)}
      showClear={lengthIntervals.length > 0}
      onClear={handleClear}
    >
      {lengthOptions.map((interval) => (
        <label
          key={interval}
          className="filters__dropdown-option filters__dropdown-option--checkbox"
        >
          <input
            type="checkbox"
            checked={lengthIntervals.includes(interval)}
            onChange={() => handleToggle(interval)}
          />
          <span>{getLengthLabel(interval)}</span>
        </label>
      ))}
    </Dropdown>
  );
}

