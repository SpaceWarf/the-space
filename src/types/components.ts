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

/**
 * Base card props
 */
export interface BaseCardProps {
  /** Card title */
  title: string;
  /** Optional subtitle */
  subtitle?: string;
  /** Optional actions (buttons, etc.) */
  actions?: ReactNode;
  /** Click handler */
  onClick?: () => void;
  /** Optional class name */
  className?: string;
  /** Card content */
  children?: ReactNode;
}

/**
 * Base button props
 */
export interface BaseButtonProps {
  /** Button text or content */
  children: ReactNode;
  /** Click handler */
  onClick?: () => void;
  /** Whether button is disabled */
  disabled?: boolean;
  /** Button type */
  type?: "button" | "submit" | "reset";
  /** Optional class name */
  className?: string;
  /** Optional aria label */
  "aria-label"?: string;
  /** Optional title for tooltip */
  title?: string;
}

/**
 * Utility types
 */
export type NonEmptyArray<T> = [T, ...T[]];

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

