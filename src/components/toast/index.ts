/**
 * Toast components barrel export
 */

export { Toast } from "./Toast";
export { ToastContainer } from "./ToastContainer";
export type { ToastType } from "./Toast";

/**
 * Show toast notification
 * @param message Toast message
 * @param type Toast type
 * @param duration Duration in milliseconds (default: 5000)
 */
export function showToast(
  message: string,
  type: "success" | "error" | "warning" | "info" = "info",
  duration = 5000
): void {
  const event = new CustomEvent("show-toast", {
    detail: { message, type, duration },
  });
  window.dispatchEvent(event);
}

