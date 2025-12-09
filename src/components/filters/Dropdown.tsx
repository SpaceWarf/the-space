import { useEffect, useRef } from "react";

/**
 * Dropdown component props
 */
type DropdownProps = {
  /** Label for the dropdown */
  label: string;
  /** Current selected value display text */
  displayText: React.ReactNode;
  /** Whether the dropdown is open */
  isOpen: boolean;
  /** Toggle dropdown open/close */
  onToggle: () => void;
  /** Dropdown options */
  children: React.ReactNode;
  /** Whether to show clear button */
  showClear?: boolean;
  /** Clear button click handler */
  onClear?: () => void;
  /** Whether dropdown is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Whether the dropdown is searchable */
  searchable?: boolean;
};

/**
 * Dropdown component
 * Reusable dropdown with click-outside handling
 */
export function Dropdown({
  label,
  displayText,
  isOpen,
  onToggle,
  children,
  showClear = false,
  onClear,
  disabled = false,
  className = "",
  searchable = false,
}: DropdownProps) {
  const dropdownRef = useRef<HTMLDivElement>(null);

  /**
   * Closes dropdown when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        if (isOpen) {
          onToggle();
        }
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [isOpen, onToggle]);

  return (
    <div className={`filters__group ${className}`}>
      <label className="filters__label">{label}</label>
      <div className="filters__dropdown-container" ref={dropdownRef}>
        <button
          type="button"
          className="filters__dropdown-button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-label={`${label} filter`}
          disabled={disabled}
        >
          <span className="filters__dropdown-button-text">{displayText}</span>
          <div className="filters__dropdown-button-actions">
            {showClear && onClear && (
              <button
                type="button"
                className="filters__clear filters__clear--inline"
                onClick={(e) => {
                  e.stopPropagation();
                  onClear();
                }}
                aria-label={`Clear ${label.toLowerCase()}`}
                title={`Clear ${label.toLowerCase()}`}
              >
                <i className="fas fa-times" />
              </button>
            )}
            <i className="fas fa-chevron-down" />
          </div>
        </button>
        {isOpen && (
          <div
            className={`filters__dropdown ${
              searchable ? "filters__dropdown--searchable" : ""
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

