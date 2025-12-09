import { useEffect, useState } from "react";
import { Toast, type ToastType } from "./Toast";
import "./toast-container.scss";

/**
 * Toast item
 */
type ToastItem = {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
};

/**
 * Toast container component
 * Manages and displays multiple toast notifications
 */
export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    // Listen for toast events
    const handleToast = (event: CustomEvent<Omit<ToastItem, "id">>) => {
      const toast: ToastItem = {
        id: `toast-${Date.now()}-${Math.random()}`,
        ...event.detail,
      };
      setToasts((prev) => [...prev, toast]);
    };

    window.addEventListener("show-toast", handleToast as EventListener);

    return () => {
      window.removeEventListener("show-toast", handleToast as EventListener);
    };
  }, []);

  const handleDismiss = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      className="toast-container"
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          duration={toast.duration}
          onDismiss={() => handleDismiss(toast.id)}
        />
      ))}
    </div>
  );
}

