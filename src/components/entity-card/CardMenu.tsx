import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { UI_CONSTANTS } from "../../constants/ui";
import "./card-menu.scss";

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

/** Width of the dropdown in pixels (used to right-align it to the trigger). */
const DROPDOWN_WIDTH = 180;
/** Viewport padding kept when clamping the dropdown position. */
const VIEWPORT_PADDING = 8;

/**
 * CardMenu component
 * A persistent, always-visible overlay "..." menu for entity cards. The trigger
 * is always tappable (touch-friendly), and the dropdown is rendered in a portal
 * with fixed positioning so it escapes the card's clipped/transformed bounds and
 * stacks above other content. Clicks are contained so they never trigger the
 * card's own navigation.
 */
export function CardMenu({ items, ariaLabel }: CardMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(
    null
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  /**
   * Positions the fixed dropdown just below the trigger, right-aligned and
   * clamped to the viewport.
   */
  const updatePosition = useCallback(() => {
    if (!buttonRef.current) {
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    const maxLeft = window.innerWidth - DROPDOWN_WIDTH - VIEWPORT_PADDING;
    const left = Math.max(
      VIEWPORT_PADDING,
      Math.min(rect.right - DROPDOWN_WIDTH, maxLeft)
    );
    setPosition({ top: rect.bottom + 4, left });
  }, []);

  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, updatePosition]);

  /**
   * Closes on outside click, and on scroll/resize (the fixed dropdown would
   * otherwise detach from its trigger).
   */
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const handleReposition = () => setIsOpen(false);
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [isOpen]);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="entity-card__menu" onClick={(e) => e.stopPropagation()}>
      <button
        ref={buttonRef}
        type="button"
        className="entity-card__menu-button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((open) => !open);
        }}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={ariaLabel}
        title={ariaLabel}
      >
        <i className="fas fa-ellipsis-v" aria-hidden="true" />
      </button>
      {isOpen &&
        position &&
        createPortal(
          <div
            ref={dropdownRef}
            className="entity-card__menu-dropdown"
            role="menu"
            style={{
              top: `${position.top}px`,
              left: `${position.left}px`,
              width: `${DROPDOWN_WIDTH}px`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`entity-card__menu-item ${
                  item.danger ? "entity-card__menu-item--danger" : ""
                }`}
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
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
          </div>,
          document.body
        )}
    </div>
  );
}
