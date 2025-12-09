import React from "react";
import "./empty-state.scss";

/**
 * Empty state props
 */
type EmptyStateProps = {
  /** Icon class name (FontAwesome) */
  icon: string;
  /** Main message */
  title: string;
  /** Optional description or actionable steps */
  description?: string | React.ReactNode;
  /** Optional action button */
  action?: React.ReactNode;
  /** Additional CSS class names */
  className?: string;
};

/**
 * EmptyState component
 * Displays an engaging empty state with icon, message, and optional action
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div className={`empty-state ${className}`} role="status" aria-live="polite">
      <div className="empty-state__icon-container">
        <i className={`fas ${icon} empty-state__icon`} aria-hidden="true" />
      </div>
      <h3 className="empty-state__title">{title}</h3>
      {description && (
        <p className="empty-state__description">{description}</p>
      )}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}

