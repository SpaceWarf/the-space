import { useEffect, useState } from "react";
import "./collapsible-section.scss";

/**
 * Collapsible section props
 */
type CollapsibleSectionProps = {
  /** Section title */
  title: string;
  /** Count badge number */
  count: number;
  /** Whether the section is initially expanded */
  defaultExpanded?: boolean;
  /** Optional icon class name (FontAwesome) */
  icon?: string;
  /** Section content */
  children: React.ReactNode;
};

/**
 * Collapsible section component
 * Displays a collapsible section with a count badge
 */
export function CollapsibleSection({
  title,
  count,
  defaultExpanded = true,
  icon,
  children,
}: CollapsibleSectionProps) {
  // Auto-collapse if count is 0, otherwise use defaultExpanded
  const [isExpanded, setIsExpanded] = useState(
    count > 0 ? defaultExpanded : false
  );

  /**
   * Auto-collapse when count becomes 0
   */
  useEffect(() => {
    if (count === 0) {
      setIsExpanded(false);
    }
  }, [count]);

  /**
   * Update expanded state when defaultExpanded changes
   */
  useEffect(() => {
    if (count > 0) {
      setIsExpanded(defaultExpanded);
    }
  }, [defaultExpanded, count]);

  return (
    <div className="collapsible-section">
      <button
        type="button"
        className="collapsible-section__header"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
      >
        <div className="collapsible-section__title-group">
          {icon && (
            <i className={`fas ${icon} collapsible-section__icon`} />
          )}
          <h2 className="collapsible-section__title">{title}</h2>
          <span className="collapsible-section__badge">{count}</span>
        </div>
        <i
          className={`fas fa-chevron-down collapsible-section__arrow ${
            isExpanded ? "collapsible-section__arrow--expanded" : ""
          }`}
        />
      </button>
      {isExpanded && (
        <div className="collapsible-section__content">{children}</div>
      )}
    </div>
  );
}

