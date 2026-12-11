import { useState } from "react";
import { UI_CONSTANTS } from "../../constants/ui";
import { ErrorHandler } from "../../utils/errorHandler";
import "./user-row.scss";

/**
 * CodeChip component props
 */
type CodeChipProps = {
  /** The friend code to display */
  code: string;
  /** Subtle variant: quieter surface for established relationships */
  subtle?: boolean;
};

/**
 * CodeChip component
 * Monospace chip that copies a friend code to the clipboard on click.
 */
export function CodeChip({ code, subtle = false }: CodeChipProps) {
  const [copied, setCopied] = useState(false);

  /**
   * Handles copying the code to the clipboard
   */
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, UI_CONSTANTS.SUCCESS_MESSAGE_DURATION);
    } catch (err) {
      ErrorHandler.handle(err, "Copy Friend Code");
    }
  };

  return (
    <button
      type="button"
      className={`code-chip${subtle ? " code-chip--subtle" : ""}${
        copied ? " code-chip--copied" : ""
      }`}
      onClick={handleCopy}
      title={copied ? "Copied!" : "Copy friend code"}
      aria-label={copied ? "Copied!" : `Copy friend code ${code}`}
    >
      <span className="code-chip__value">{code}</span>
      <i
        className={`fas ${copied ? "fa-check" : "fa-copy"} code-chip__icon`}
        aria-hidden="true"
      />
    </button>
  );
}
