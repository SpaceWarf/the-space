import { useCallback, useEffect, useRef, useState } from "react";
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
  /** Whether to show horizontal scroll arrows (default: false) */
  showScrollArrows?: boolean;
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
  showScrollArrows = false,
}: HomeSectionProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  /** Persist the wrap preference for this section in localStorage so it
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

  // Scroll step — three card widths + gaps (3 × 236px)
  const scrollStep = 708;

  // ───────────────────────────────────────────────────────────────────────
  // Scroll-arrow state
  // The actual scrollable element is the INNER row (.home-sections__row,
  // .pinned-items__row, .almost-completed-collections__row).
  // We track it via a callback ref so scroll metrics are always read from
  // the current element during render (no stale closures).
  // ───────────────────────────────────────────────────────────────────────
  const rowRef = useRef<HTMLElement | null>(null);
  const scrollMetrics = useRef({ left: 0, width: 0, scrollWidth: 0 });
  const [, forceUpdate] = useState(0);

  // Attach / detach scroll listener on the inner row whenever the container
  // changes (expanded ↔ collapsed, or first mount).
  // We force a re-render after setting initial metrics so the arrows appear
  // on the next paint (the callback ref runs after the render phase).
  const setContainer = useCallback(
    (node: HTMLDivElement | null) => {
      // Remove scroll listener from the previous row
      const oldRow = rowRef.current;
      if (oldRow) {
        oldRow.removeEventListener("scroll", onScroll);
      }

      // Find the actual scrollable row inside the container
      const row =
        node?.querySelector<HTMLElement>(
          ".home-sections__row, .pinned-items__row, .almost-completed-collections__row"
        ) ?? null;

      // Update both the ref (for render-time reads) and the DOM reference
      rowRef.current = row;

      // Attach scroll listener to the inner row
      if (row) {
        // Capture metrics immediately (row overflow may differ between
        // wrap and scroll modes, so we always re-read on attach).
        scrollMetrics.current = {
          left: row.scrollLeft,
          width: row.clientWidth,
          scrollWidth: row.scrollWidth,
        };
        row.addEventListener("scroll", onScroll, { passive: true });
        forceUpdate((n) => n + 1);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isExpanded, isWrap] // re-run when expand or wrap state changes
  );

  const onScroll = () => {
    const row = rowRef.current;
    if (!row) return;
    scrollMetrics.current = {
      left: row.scrollLeft,
      width: row.clientWidth,
      scrollWidth: row.scrollWidth,
    };
    forceUpdate((n) => n + 1);
  };

  // Re-read the scroll metrics when the window resizes: the row's overflow can
  // change with the viewport (fewer/more cards fit, wrap mode reflows), and
  // without this the arrow enabled-state goes stale after a resize. The listener
  // reads through rowRef, so it always sees the current row (or none, while
  // collapsed).
  useEffect(() => {
    const handleResize = () => {
      const row = rowRef.current;
      if (!row) return;
      scrollMetrics.current = {
        left: row.scrollLeft,
        width: row.clientWidth,
        scrollWidth: row.scrollWidth,
      };
      forceUpdate((n) => n + 1);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  const handleScrollLeft = () => {
    const row = rowRef.current;
    if (!row) return;
    row.scrollBy({ left: -scrollStep, behavior: "smooth" });
  };

  const handleScrollRight = () => {
    const row = rowRef.current;
    if (!row) return;
    row.scrollBy({ left: scrollStep, behavior: "smooth" });
  };

  // Disabled state — computed from the row's scroll metrics.
  // rowRef.current is null until the effect runs (first render), so we
  // default to left=disabled / right=enabled which is visually correct.
  const row = rowRef.current;
  const leftDisabled = row
    ? scrollMetrics.current.left <= 0
    : true;
  const rightDisabled = row
    ? scrollMetrics.current.left + scrollMetrics.current.width >=
      scrollMetrics.current.scrollWidth - 1
    : false;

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
        <div className="home-section__header-actions">
          {showScrollArrows && !isWrap && count > 0 && row &&
            scrollMetrics.current.scrollWidth > scrollMetrics.current.width + 1 && (
            <div className="home-section__arrows">
              <button
                type="button"
                className="home-section__arrow home-section__arrow--left"
                onClick={handleScrollLeft}
                disabled={leftDisabled}
                aria-label="Scroll left"
                title="Scroll left"
              >
                <i className="fas fa-chevron-left" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="home-section__arrow home-section__arrow--right"
                onClick={handleScrollRight}
                disabled={rightDisabled}
                aria-label="Scroll right"
                title="Scroll right"
              >
                <i className="fas fa-chevron-right" aria-hidden="true" />
              </button>
            </div>
          )}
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
      </div>
      <div
        ref={setContainer}
        className={`home-section__content${isWrap ? " home-section__content--wrap" : ""}`}
      >
        {isExpanded && children}
      </div>
    </section>
  );
}
