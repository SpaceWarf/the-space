import React, { useEffect, useRef, useState } from "react";
import { UI_CONSTANTS } from "../../constants/ui";

/**
 * A single action in a card's overflow menu.
 */
export type CardMenuItem = {
  /** Stable key */
  id: string;
  /** Font Awesome icon class (e.g. "fas fa-pen") */
  icon: string;
  /** Menu item label */
  label: string;
  /** Invoked when the item is selected */
  onClick: (e: React.MouseEvent) => void;
  /** Renders the item in a destructive/danger style */
  danger?: boolean;
  /** Optional count badge (e.g. share count on a "Share" item) */
  badge?: number;
};

type CardMenuProps = {
  /** Actions rendered in the dropdown */
  items: CardMenuItem[];
  /** Accessible label for the trigger button */
  ariaLabel: string;
};

/**
 * CardMenu component
 * A kebab (three-dot) button that toggles a dropdown of actions, with
 * click-outside dismissal. Used by EntityCard for per-card options.
 */
export function CardMenu({ items, ariaLabel }: CardMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  /**
   * Closes the menu when clicking outside of it.
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="entity-card__menu" ref={menuRef}>
      <button
        type="button"
        className="entity-card__menu-button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((open) => !open);
        }}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title={ariaLabel}
      >
        <i className="fas fa-ellipsis-v" aria-hidden="true" />
      </button>
      {isOpen && (
        <div className="entity-card__menu-dropdown" role="menu">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`entity-card__menu-item ${
                item.danger ? "entity-card__menu-item--danger" : ""
              }`}
              role="menuitem"
              onClick={(e) => {
                setIsOpen(false);
                item.onClick(e);
              }}
            >
              <i className={item.icon} aria-hidden="true" />
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="entity-card__share-badge">
                  {item.badge > UI_CONSTANTS.BADGE_MAX_COUNT
                    ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                    : item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
