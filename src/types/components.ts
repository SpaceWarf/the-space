/**
 * Shared component prop types
 * Common interfaces for reusable components
 */

import type { ReactNode } from "react";

/**
 * Base modal props
 */
export interface BaseModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal should close */
  onClose: () => void;
  /** Modal title */
  title: string;
  /** Modal content */
  children: ReactNode;
  /** Optional footer content */
  footer?: ReactNode;
  /** Optional class name */
  className?: string;
}

