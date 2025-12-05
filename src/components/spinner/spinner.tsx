import type { SpinnerSize } from "../../state/spinner";
import "./spinner.scss";

/**
 * Spinner variant types
 */
type SpinnerVariant = "default" | "dots" | "pulse" | "ring";

/**
 * Spinner component props
 */
type SpinnerProps = {
  /** The size of the spinner */
  size?: SpinnerSize;
  /** Optional text to display below the spinner */
  text?: string;
  /** Whether to center the spinner in its container */
  centered?: boolean;
  /** Spinner variant style */
  variant?: SpinnerVariant;
  /** Custom color for the spinner (overrides theme default) */
  color?: string;
  /** Additional CSS class names */
  className?: string;
};

/**
 * Generic animated loading spinner component
 * Supports multiple visual variants and sizes
 */
export function Spinner({
  size = "medium",
  text,
  centered = false,
  variant = "default",
  color,
  className = "",
}: SpinnerProps) {
  const classNames = [
    "spinner",
    `spinner--${size}`,
    `spinner--${variant}`,
    centered ? "spinner--centered" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const spinnerStyle = color ? { color } : undefined;

  const renderSpinner = () => {
    switch (variant) {
      case "dots":
        return (
          <div className="spinner__dots" style={spinnerStyle}>
            <span></span>
            <span></span>
            <span></span>
          </div>
        );
      case "pulse":
        return (
          <div className="spinner__pulse" style={spinnerStyle}>
            <div></div>
            <div></div>
            <div></div>
          </div>
        );
      case "ring":
        return (
          <div className="spinner__ring" style={spinnerStyle}>
            <div></div>
            <div></div>
            <div></div>
            <div></div>
          </div>
        );
      case "default":
      default:
        return (
          <div className="spinner__circle" style={spinnerStyle}></div>
        );
    }
  };

  return (
    <div className={classNames} role="status" aria-label={text || "Loading"}>
      {renderSpinner()}
      {text && <p className="spinner__text">{text}</p>}
    </div>
  );
}
