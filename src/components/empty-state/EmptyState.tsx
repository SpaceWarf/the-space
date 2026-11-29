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
  /** Optional description text — supporting context below the title */
  description?: string | React.ReactNode;
  /** Primary action — rendered as a prominent CTA (button, Link, etc.) */
  action?: React.ReactNode;
  /** Secondary action — rendered alongside or below the primary action */
  secondaryAction?: React.ReactNode;
  /** Optional illustrative image/SVG URL (reserved for future use) */
  image?: string;
  /** Whether the empty state spans the full container width */
  fullWidth?: boolean;
  /** Additional CSS class names */
  className?: string;
};

/**
 * EmptyState component
 * Displays an engaging empty state with icon, message, and optional actions
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  image,
  fullWidth = false,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`empty-state${fullWidth ? " empty-state--full" : ""}${className ? ` ${className}` : ""}`}
      role="status"
      aria-live="polite"
    >
      {image && <img className="empty-state__image" src={image} alt="" />}
      <div className="empty-state__icon-container">
        <i className={`fas ${icon} empty-state__icon`} aria-hidden="true" />
      </div>
      <h3 className="empty-state__title">{title}</h3>
      {description && (
        <p className="empty-state__description">{description}</p>
      )}
      {(action || secondaryAction) && (
        <div className="empty-state__actions">
          {action && <div className="empty-state__action">{action}</div>}
          {secondaryAction && (
            <div className="empty-state__secondary-action">
              {secondaryAction}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
