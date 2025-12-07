import type { ReactNode } from "react";
import { Link } from "react-router";
import "./button.scss";

/**
 * Button variant types
 */
export type ButtonVariant = "primary" | "secondary" | "danger";

/**
 * Button component props
 */
type ButtonProps = {
  /** Button content */
  children: ReactNode;
  /** Button variant */
  variant?: ButtonVariant;
  /** Click handler */
  onClick?: () => void;
  /** Button type */
  type?: "button" | "submit" | "reset";
  /** Whether button is disabled */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Icon to display before text */
  icon?: ReactNode;
  /** Link URL (if provided, renders as Link instead of button) */
  to?: string;
};

/**
 * Button component
 * Reusable button with consistent styling across the app
 */
export function Button({
  children,
  variant = "primary",
  onClick,
  type = "button",
  disabled = false,
  className = "",
  icon,
  to,
}: ButtonProps) {
  const baseClassName = `button button--${variant}`;
  const combinedClassName = className
    ? `${baseClassName} ${className}`
    : baseClassName;

  const content = (
    <>
      {icon && <span className="button__icon">{icon}</span>}
      <span className="button__text">{children}</span>
    </>
  );

  // If 'to' prop is provided, render as Link
  if (to) {
    return (
      <Link to={to} className={combinedClassName} onClick={onClick}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={combinedClassName}
      onClick={onClick}
      disabled={disabled}
    >
      {content}
    </button>
  );
}
