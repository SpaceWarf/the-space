import { useEffect, useState } from "react";
import "../styles/home-section.scss";

/**
 * Home section props
 */
type HomeSectionProps = {
  /** Section title */
  title: string;
  /** Count badge number */
  count: number;
  /** Optional icon class name (FontAwesome) */
  icon?: string;
  /** Section content */
  children: React.ReactNode;
  /** Optional "view all" navigation link */
  onViewAll?: () => void;
  /** Optional view all label (default: "View All") */
  viewAllLabel?: string;
  /** Whether the section is initially expanded (default: true) */
  defaultExpanded?: boolean;
};

/**
 * Home section component
 * Displays a collapsible section with a title bar and horizontal row
 * (Jellyfin-style: no card enclosure, full-width section header).
 */
export function HomeSection({
  title,
  count,
  icon,
  children,
  onViewAll,
  viewAllLabel = "View All",
  defaultExpanded = true,
}: HomeSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  /**
   * Persist the wrap preference for this section in localStorage so it
   * survives page navigations and browser reloads.
   */
  const STORAGE_KEY = `home-section-${title}-wrap`;

  const [isWrap, setIsWrap] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(isWrap));
    } catch {
      // localStorage unavailable (private browsing, etc.) — silently ignore
    }
  }, [STORAGE_KEY, isWrap]);

  return (
    <section className={`home-section${isExpanded ? "" : " home-section--collapsed"}`}>
      <div className="home-section__header">
        <div className="home-section__title-group">
          {icon && <i className={`fas ${icon} home-section__icon`} aria-hidden="true" />}
          <h2 className="home-section__title">{title}</h2>
          {count > 0 && (
            <>
              <span className="home-section__badge">{count}</span>
              <button
                type="button"
                className={`home-section__layout${isWrap ? " home-section__layout--wrap" : ""}`}
                onClick={() => setIsWrap(!isWrap)}
                aria-label={isWrap ? "Switch to scroll layout" : "Switch to wrap layout"}
                title={isWrap ? "Wrap mode" : "Scroll mode"}
              >
                <i className={`fas ${isWrap ? "fa-grip-lines" : "fa-solid fa-grid-2"}`} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="home-section__collapse"
                onClick={() => setIsExpanded(!isExpanded)}
                aria-expanded={isExpanded}
                aria-label={isExpanded ? `Collapse ${title}` : `Expand ${title}`}
              >
                <i className={`fas fa-chevron-down home-section__chevron${isExpanded ? "" : " home-section__chevron--collapsed"}`} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
        {onViewAll && (
          <button
            type="button"
            className="home-section__view-all"
            onClick={onViewAll}
          >
            {viewAllLabel}
            <i className="fas fa-chevron-right" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className={`home-section__content${isWrap ? " home-section__content--wrap" : ""}`}>
        {isExpanded && children}
      </div>
    </section>
  );
}
