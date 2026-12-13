import { useEffect, useState, type ReactNode } from "react";
import "./filter-panel.scss";

/**
 * Props for the FilterPanel component.
 */
interface FilterPanelProps {
  /** The panel heading (defaults to "Filters") */
  title?: string;
  /** The Font Awesome icon class for the heading (defaults to "fa-filter") */
  icon?: string;
  /** Whether any filter in the panel is active (drives the reset button's visibility) */
  hasActiveFilters: boolean;
  /** Called when the reset button is clicked */
  onReset: () => void;
  /** Extra class on the collapsible body (for page-specific grid tweaks) */
  contentClassName?: string;
  /** The filter controls rendered inside the collapsible body */
  children: ReactNode;
}

/**
 * The collapsible filter panel chrome shared by the Library, List Detail, and
 * Discover pages: an expand/collapse header (expanded on desktop, collapsed on
 * mobile, auto-expanded when the window grows past the mobile breakpoint) with
 * a reset button that appears only while a filter is active. The panel body
 * holds the page's own filter controls.
 */
export function FilterPanel({
  title = "Filters",
  icon = "fa-filter",
  hasActiveFilters,
  onReset,
  contentClassName,
  children,
}: FilterPanelProps) {
  // Expanded by default on desktop, collapsed on mobile (≤768px) — the
  // app-wide convention for the collapsible filter panel.
  const [isExpanded, setIsExpanded] = useState<boolean>(() => {
    if (typeof window === "undefined") {
      return true;
    }
    return window.innerWidth > 768;
  });

  // Growing the window past the mobile breakpoint expands a collapsed panel.
  useEffect(() => {
    const handleResize = (): void => {
      if (window.innerWidth > 768) {
        setIsExpanded(true);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  const toggle = (): void => {
    setIsExpanded((previous) => !previous);
  };

  return (
    <div
      className={`filters-panel ${
        !isExpanded ? "filters-panel--collapsed" : ""
      }`}
    >
      <div
        className={`filters-panel__header ${
          isExpanded ? "filters-panel__header--expanded" : ""
        }`}
      >
        <div
          className="filters-panel__header-content"
          onClick={toggle}
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          aria-label={isExpanded ? "Collapse filters" : "Expand filters"}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              toggle();
            }
          }}
        >
          <div className="filters-panel__title-group">
            <i
              className={`fas ${icon} filters-panel__icon`}
              aria-hidden="true"
            />
            <h2 className="filters-panel__title">{title}</h2>
          </div>
          <button
            type="button"
            className="filters-panel__reset"
            onClick={(event) => {
              event.stopPropagation();
              onReset();
            }}
            aria-label="Reset all filters"
            title="Reset all filters"
            style={{
              visibility: hasActiveFilters ? "visible" : "hidden",
              opacity: hasActiveFilters ? 1 : 0,
              pointerEvents: hasActiveFilters ? "auto" : "none",
            }}
          >
            <i className="fas fa-times" aria-hidden="true" />
          </button>
          <i
            className={`fas fa-chevron-down filters-panel__arrow ${
              isExpanded ? "filters-panel__arrow--expanded" : ""
            }`}
            aria-hidden="true"
          />
        </div>
      </div>
      {isExpanded && (
        <div
          className={`filters-panel__content${
            contentClassName ? ` ${contentClassName}` : ""
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
