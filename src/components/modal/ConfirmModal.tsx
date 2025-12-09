import React from "react";
import { BaseModal } from "./BaseModal";
import { Spinner } from "../spinner/spinner";
import "./confirm-modal.scss";

/**
 * ConfirmModal component props
 */
type ConfirmModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal should close */
  onClose: () => void;
  /** Modal title */
  title: string;
  /** Confirmation message */
  message: string | React.ReactNode;
  /** Label for the confirm button */
  confirmLabel?: string;
  /** Label for the cancel button */
  cancelLabel?: string;
  /** Whether the confirm action is in progress */
  isProcessing?: boolean;
  /** Callback when confirm is clicked */
  onConfirm: () => void | Promise<void>;
  /** Whether the confirm button should be styled as danger */
  danger?: boolean;
};

/**
 * Generic confirmation modal component
 * Provides a consistent confirmation dialog pattern
 */
export function ConfirmModal({
  isOpen,
  onClose,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  isProcessing = false,
  onConfirm,
  danger = false,
}: ConfirmModalProps) {
  /**
   * Handles confirm button click
   */
  const handleConfirm = async () => {
    await onConfirm();
  };

  const footer = (
    <>
      <button
        type="button"
        className="confirm-modal__button confirm-modal__button--secondary"
        onClick={onClose}
        disabled={isProcessing}
        aria-label={cancelLabel}
      >
        {cancelLabel}
      </button>
      <button
        type="button"
        className={`confirm-modal__button ${
          danger
            ? "confirm-modal__button--danger"
            : "confirm-modal__button--primary"
        }`}
        onClick={handleConfirm}
        disabled={isProcessing}
        aria-label={confirmLabel}
      >
        {isProcessing ? (
          <>
            <Spinner size="small" variant="dots" />
            <span>Processing...</span>
          </>
        ) : (
          confirmLabel
        )}
      </button>
    </>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={footer}
      className="confirm-modal"
    >
      <div className="confirm-modal__message">{message}</div>
    </BaseModal>
  );
}

