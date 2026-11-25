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
};

/**
 * Home section component
 * Displays a non-collapsible section with a title bar and horizontal row
 * (Jellyfin-style: no card enclosure, full-width section header).
 */
export function HomeSection({
  title,
  count,
  icon,
  children,
  onViewAll,
  viewAllLabel = "View All",
}: HomeSectionProps) {
  return (
    <section className="home-section">
      <div className="home-section__header">
        <div className="home-section__title-group">
          {icon && <i className={`fas ${icon} home-section__icon`} aria-hidden="true" />}
          <h2 className="home-section__title">{title}</h2>
          {count > 0 && <span className="home-section__badge">{count}</span>}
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
      <div className="home-section__content">{children}</div>
    </section>
  );
}
