import { useEffect, useRef } from "react";
import { useFocusTrap } from "../../hooks";
import type { BaseModalProps } from "../../types/components";
import "./base-modal.scss";

/**
 * Base modal component
 * Provides consistent modal structure with accessibility features
 */
export function BaseModal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  className = "",
}: BaseModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  useFocusTrap(isOpen, modalRef);

  useEffect(() => {
    if (isOpen) {
      // Store the previously focused element
      previousActiveElementRef.current = document.activeElement as HTMLElement;

      // Prevent body scroll when modal is open
      document.body.style.overflow = "hidden";

      // Focus the first input field in the modal if it exists
      // This ensures input fields are focused even if they come after the close button
      const modalContent = modalRef.current;
      if (modalContent) {
        const firstInput = modalContent.querySelector<HTMLElement>(
          "input[type='text'], input[type='email'], input[type='password'], input[type='number'], textarea"
        );
        if (firstInput) {
          // Use setTimeout to ensure the modal is fully rendered
          setTimeout(() => {
            firstInput.focus();
          }, 0);
        }
      }
    } else {
      // Restore body scroll
      document.body.style.overflow = "";

      // Restore focus to previous element
      if (previousActiveElementRef.current) {
        previousActiveElementRef.current.focus();
      }
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
    }

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className={`base-modal ${className}`}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        ref={modalRef}
        className="base-modal__content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="base-modal__header">
          <h2 id="modal-title" className="base-modal__title">
            {title}
          </h2>
          <button
            type="button"
            className="base-modal__close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <i className="fas fa-times" aria-hidden="true" />
          </button>
        </div>
        <div className="base-modal__body">{children}</div>
        {footer && <div className="base-modal__footer">{footer}</div>}
      </div>
    </div>
  );
}

