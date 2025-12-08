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
};

/**
 * Home section component
 * Displays a non-collapsible section with a count badge (for homepage use)
 */
export function HomeSection({
  title,
  count,
  icon,
  children,
}: HomeSectionProps) {
  return (
    <div className="home-section">
      <div className="home-section__header">
        <div className="home-section__title-group">
          {icon && <i className={`fas ${icon} home-section__icon`} />}
          <h2 className="home-section__title">{title}</h2>
          <span className="home-section__badge">{count}</span>
        </div>
      </div>
      <div className="home-section__content">{children}</div>
    </div>
  );
}

