import { useState } from "react";
import { DECADE_OPTIONS, getDecadeLabel, getDecadeYears } from "./utils";
import { Dropdown } from "./Dropdown";

/**
 * YearFilter component props
 */
type YearFilterProps = {
  /** Selected decade start year (null = any decade) */
  decade: number | null;
  /** Selected exact release year within the decade (null = any year) */
  year: number | null;
  /** Decade change handler */
  onDecadeChange: (decade: number | null) => void;
  /** Year change handler */
  onYearChange: (year: number | null) => void;
};

/**
 * YearFilter component
 * Provides a single-select decade dropdown (1900s–2020s) plus a year dropdown
 * that appears while a decade is selected and lists that decade's ten years.
 */
export function YearFilter({
  decade,
  year,
  onDecadeChange,
  onYearChange,
}: YearFilterProps) {
  const [decadeOpen, setDecadeOpen] = useState(false);
  const [yearOpen, setYearOpen] = useState(false);

  const handleDecadeChange = (nextDecade: number | null) => {
    // The year list belongs to the decade, so changing the decade clears the
    // selected year along with it.
    onDecadeChange(nextDecade);
    onYearChange(null);
    setDecadeOpen(false);
    setYearOpen(false);
  };

  return (
    <>
      <Dropdown
        label="Decade"
        displayText={decade === null ? "All Decades" : getDecadeLabel(decade)}
        isOpen={decadeOpen}
        onToggle={() => setDecadeOpen(!decadeOpen)}
        showClear={decade !== null}
        onClear={() => handleDecadeChange(null)}
      >
        {DECADE_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            className={`filters__dropdown-option ${
              decade === option ? "filters__dropdown-option--selected" : ""
            }`}
            onClick={() => handleDecadeChange(option)}
          >
            <span>{getDecadeLabel(option)}</span>
          </button>
        ))}
      </Dropdown>

      {decade !== null && (
        <Dropdown
          label="Year"
          displayText={year === null ? "All Years" : String(year)}
          isOpen={yearOpen}
          onToggle={() => setYearOpen(!yearOpen)}
          showClear={year !== null}
          onClear={() => {
            onYearChange(null);
            setYearOpen(false);
          }}
        >
          {getDecadeYears(decade).map((option) => (
            <button
              key={option}
              type="button"
              className={`filters__dropdown-option ${
                year === option ? "filters__dropdown-option--selected" : ""
              }`}
              onClick={() => {
                onYearChange(option);
                setYearOpen(false);
              }}
            >
              <span>{option}</span>
            </button>
          ))}
        </Dropdown>
      )}
    </>
  );
}