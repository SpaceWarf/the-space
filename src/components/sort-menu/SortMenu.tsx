import { useEffect, useId, useRef, useState } from "react";
import "./sort-menu.scss";

/**
 * A single option in a {@link SortMenu}.
 */
export type SortOption<T extends string> = {
  /** Value stored/emitted for this option */
  id: T;
  /** Human-readable label */
  label: string;
};

type SortMenuProps<T extends string> = {
  /** Available sort options */
  options: SortOption<T>[];
  /** Currently selected option id */
  value: T;
  /** Invoked with the newly selected option id */
  onChange: (value: T) => void;
  /** Leading label (default: "Sort") */
  label?: string;
};

/**
 * SortMenu component
 * A compact, accessible sort selector used in browse toolbars. Renders a custom
 * dropdown (rather than a native select) so the menu matches the app's dropdown
 * styling. Kept generic over the option id union.
 */
export function SortMenu<T extends string>({
  options,
  value,
  onChange,
  label = "Sort",
}: SortMenuProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  /**
   * The label of the currently selected option (falls back to empty string).
   */
  const selectedLabel =
    options.find((option) => option.id === value)?.label ?? "";

  /**
   * Closes the menu on outside click or Escape while it is open.
   */
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  /**
   * Selects an option and closes the menu.
   */
  const handleSelect = (id: T): void => {
    onChange(id);
    setIsOpen(false);
  };

  return (
    <div className="sort-menu" ref={containerRef}>
      <span className="sort-menu__label" id={`${listId}-label`}>
        {label}
      </span>
      <div className="sort-menu__control">
        <button
          type="button"
          className="sort-menu__trigger"
          onClick={() => setIsOpen((previous) => !previous)}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-labelledby={`${listId}-label`}
        >
          <span className="sort-menu__value">{selectedLabel}</span>
          <i
            className={`fas fa-chevron-down sort-menu__caret ${
              isOpen ? "sort-menu__caret--open" : ""
            }`}
            aria-hidden="true"
          />
        </button>
        {isOpen && (
          <ul
            className="sort-menu__list"
            role="listbox"
            aria-labelledby={`${listId}-label`}
          >
            {options.map((option) => {
              const isSelected = option.id === value;
              return (
                <li key={option.id} role="none">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`sort-menu__option ${
                      isSelected ? "sort-menu__option--selected" : ""
                    }`}
                    onClick={() => handleSelect(option.id)}
                  >
                    <span>{option.label}</span>
                    {isSelected && (
                      <i className="fas fa-check" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
