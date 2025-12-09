import { useEffect, useState } from "react";
import { UI_CONSTANTS } from "../../constants/ui";
import "./toast.scss";

/**
 * Toast type
 */
export type ToastType = "success" | "error" | "warning" | "info";

/**
 * Toast props
 */
type ToastProps = {
  /** Toast message */
  message: string;
  /** Toast type */
  type: ToastType;
  /** Duration in milliseconds (0 = no auto-dismiss) */
  duration?: number;
  /** Callback when toast is dismissed */
  onDismiss: () => void;
};

/**
 * Toast component
 * Displays temporary notification messages
 */
export function Toast({
  message,
  type,
  duration = UI_CONSTANTS.TOAST_AUTO_DISMISS_DELAY,
  onDismiss,
}: ToastProps) {
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        setIsVisible(false);
        setTimeout(onDismiss, UI_CONSTANTS.TOAST_ANIMATION_DELAY); // Wait for animation
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [duration, onDismiss]);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(onDismiss, UI_CONSTANTS.TOAST_ANIMATION_DELAY);
  };

  const getIcon = () => {
    switch (type) {
      case "success":
        return "fa-check-circle";
      case "error":
        return "fa-exclamation-circle";
      case "warning":
        return "fa-exclamation-triangle";
      case "info":
        return "fa-info-circle";
      default:
        return "fa-info-circle";
    }
  };

  return (
    <div
      className={`toast toast--${type} ${isVisible ? "toast--visible" : ""}`}
      role="alert"
      aria-live="polite"
    >
      <div className="toast__content">
        <i className={`fas ${getIcon()} toast__icon`} aria-hidden="true" />
        <span className="toast__message">{message}</span>
      </div>
      <button
        type="button"
        className="toast__close"
        onClick={handleDismiss}
        aria-label="Dismiss notification"
      >
        <i className="fas fa-times" aria-hidden="true" />
      </button>
    </div>
  );
}

