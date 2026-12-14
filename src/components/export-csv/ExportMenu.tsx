import { useEffect, useRef, useState } from "react";
import "./export-csv.scss";

/**
 * One action in an {@link ExportMenu} dropdown.
 */
export type ExportMenuItem = {
  /** Stable key */
  id: string;
  /** Font Awesome icon class (e.g. "fas fa-download") */
  icon: string;
  /** Menu item label */
  label: string;
  /** Invoked when the item is selected */
  onClick: () => void;
};

type ExportMenuProps = {
  /** Actions rendered in the dropdown */
  items: ExportMenuItem[];
  /** Trigger label (default: "Export") */
  label?: string;
  /** Trigger icon class (default: "fas fa-download") */
  icon?: string;
  /** Extra class on the trigger button, for surface-specific styling */
  triggerClassName?: string;
  /** Accessible label for the trigger (defaults to the visible label) */
  ariaLabel?: string;
};

/**
 * ExportMenu component
 * The dropdown trigger for export actions (CSV today, print later). Renders a
 * trigger button plus a portaled-free, absolutely-positioned menu list that
 * closes on selection, outside click, or Escape. Callers pass the trigger's
 * surface class (e.g. "button button--secondary" or "detail-hero__action")
 * so the trigger matches the buttons around it; the component's own styles
 * are a compatible fallback.
 */
export function ExportMenu({
  items,
  label = "Export",
  icon = "fas fa-download",
  triggerClassName = "",
  ariaLabel,
}: ExportMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
   * Selects an item and closes the menu.
   */
  const handleSelect = (item: ExportMenuItem): void => {
    setIsOpen(false);
    item.onClick();
  };

  return (
    <div className="export-menu" ref={containerRef}>
      <button
        type="button"
        className={`export-menu__trigger ${triggerClassName}`.trim()}
        onClick={() => setIsOpen((previous) => !previous)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={ariaLabel ?? label}
      >
        <i className={icon} aria-hidden="true" />
        <span className="export-menu__label">{label}</span>
        <i
          className={`fas fa-chevron-down export-menu__caret ${
            isOpen ? "export-menu__caret--open" : ""
          }`}
          aria-hidden="true"
        />
      </button>
      {isOpen && (
        <div className="export-menu__list" role="menu">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className="export-menu__item"
              onClick={() => handleSelect(item)}
            >
              <i className={item.icon} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}