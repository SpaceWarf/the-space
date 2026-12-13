import { useEffect, useRef, useState } from "react";
import "../styles/home-section.scss";

/** Selector for the inner scrollable row inside the section content */
const ROW_SELECTOR =
  ".home-sections__row, .pinned-items__row, .almost-completed-collections__row";

/** Number of cards an arrow click scrolls past (Jellyfin-style paging) */
const CARDS_PER_SCROLL_STEP = 3;

/** Scroll metrics of the inner row, plus whether a row exists at all */
type RowMetrics = {
  exists: boolean;
  left: number;
  width: number;
  scrollWidth: number;
};

const EMPTY_ROW_METRICS: RowMetrics = {
  exists: false,
  left: 0,
  width: 0,
  scrollWidth: 0,
};

/**
 * Measures the horizontal distance one "page" of cards occupies by reading the
 * first card's width and the gap to the second card, then multiplying by the
 * number of cards per step. Derived from the real layout so it cannot drift
 * from the card styles.
 */
function measureScrollStep(row: HTMLElement): number {
  const cards = Array.from(row.children).slice(0, 2);
  if (cards.length === 0) {
    return 0;
  }
  const firstRect = cards[0].getBoundingClientRect();
  let gap = 0;
  if (cards.length > 1) {
    gap = Math.max(0, cards[1].getBoundingClientRect().left - firstRect.right);
  }
  const step = firstRect.width + gap;
  return step > 0 ? step * CARDS_PER_SCROLL_STEP : 0;
}

/**
 * Home section props
 */
type HomeSectionProps = {
  /** Section title */
  title: string;
  /** Count badge number (how many items the row displays) */
  count: number;
  /**
   * Total items in the uncapped collection. When greater than `count`, the
   * badge reads "count of totalCount" so a capped row communicates the true
   * total (016). Omit when the row is not capped.
   */
  totalCount?: number;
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
 *
 * Zero-count contract (016, deliberate): sections with no content are hidden
 * entirely by their parent (the Home page never renders a section with zero
 * items), but this component's header controls — badge, wrap toggle, collapse
 * button — render consistently regardless of `count`. The header never
 * special-cases emptiness; hiding empty sections is the parent's job.
 */
export function HomeSection({
  title,
  count,
  totalCount,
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

  // ───────────────────────────────────────────────────────────────────────
  // Scroll-arrow state
  // The actual scrollable element is the INNER row (.home-sections__row,
  // .pinned-items__row, .almost-completed-collections__row). An effect finds
  // it inside the container whenever the expand/wrap state changes, keeps the
  // scroll metrics in state (so arrow enabled-state re-renders properly), and
  // measures the scroll step from the real card layout.
  // ───────────────────────────────────────────────────────────────────────
  const containerRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLElement | null>(null);
  const scrollStepRef = useRef(0);
  const [rowMetrics, setRowMetrics] = useState<RowMetrics>(EMPTY_ROW_METRICS);

  // Attach / detach the scroll + resize listeners whenever the row appears or
  // disappears (expanded ↔ collapsed, wrap ↔ scroll, or first mount).
  useEffect(() => {
    const row =
      containerRef.current?.querySelector<HTMLElement>(ROW_SELECTOR) ?? null;
    rowRef.current = row;

    if (!row) {
      setRowMetrics(EMPTY_ROW_METRICS);
      return;
    }

    const readMetrics = () => {
      setRowMetrics({
        exists: true,
        left: row.scrollLeft,
        width: row.clientWidth,
        scrollWidth: row.scrollWidth,
      });
      scrollStepRef.current = measureScrollStep(row);
    };

    // Capture metrics immediately (row overflow may differ between wrap and
    // scroll modes, so we always re-read on attach).
    readMetrics();
    row.addEventListener("scroll", readMetrics, { passive: true });
    // Re-read when the window resizes: the row's overflow can change with the
    // viewport (fewer/more cards fit, wrap mode reflows), and without this the
    // arrow enabled-state goes stale after a resize.
    window.addEventListener("resize", readMetrics);
    return () => {
      row.removeEventListener("scroll", readMetrics);
      window.removeEventListener("resize", readMetrics);
    };
  }, [isExpanded, isWrap]);

  const handleScrollLeft = () => {
    const row = rowRef.current;
    if (!row) return;
    row.scrollBy({ left: -scrollStepRef.current, behavior: "smooth" });
  };

  const handleScrollRight = () => {
    const row = rowRef.current;
    if (!row) return;
    row.scrollBy({ left: scrollStepRef.current, behavior: "smooth" });
  };

  // Disabled state — computed from the row's scroll metrics.
  const leftDisabled = !rowMetrics.exists || rowMetrics.left <= 0;
  const rightDisabled =
    !rowMetrics.exists ||
    rowMetrics.left + rowMetrics.width >= rowMetrics.scrollWidth - 1;

  // Truncated rows communicate the true total ("10 of 42"); uncapped rows show
  // the plain count. The badge, wrap toggle, and collapse button render for
  // every section regardless of count (see the zero-count contract above).
  const badgeLabel =
    totalCount !== undefined && totalCount > count
      ? `${count} of ${totalCount}`
      : `${count}`;

  return (
    <section className={`home-section${isExpanded ? "" : " home-section--collapsed"}`}>
      <div className="home-section__header">
        <div className="home-section__title-group">
          {icon && <i className={`fas ${icon} home-section__icon`} aria-hidden="true" />}
          <h2 className="home-section__title">{title}</h2>
          <span className="home-section__badge">{badgeLabel}</span>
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
        </div>
        <div className="home-section__header-actions">
          {showScrollArrows && !isWrap && rowMetrics.exists &&
            rowMetrics.scrollWidth > rowMetrics.width + 1 && (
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
        ref={containerRef}
        className={`home-section__content${isWrap ? " home-section__content--wrap" : ""}`}
      >
        {isExpanded && children}
      </div>
    </section>
  );
}
