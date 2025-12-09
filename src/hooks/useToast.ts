import { useCallback } from "react";
import { showToast, type ToastType } from "../components/toast";

/**
 * Hook for showing toast notifications
 * @returns Function to show toast
 */
export function useToast() {
  const toast = useCallback(
    (
      message: string,
      type: ToastType = "info",
      duration = 5000
    ): void => {
      showToast(message, type, duration);
    },
    []
  );

  return toast;
}

