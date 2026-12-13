import type { ReactNode } from "react";
import "./detail-hero.scss";

type DetailHeroProps = {
  /** Small uppercase label above the title (e.g. "Collection" / "Ranking") */
  eyebrow: string;
  /** Entity title */
  title: string;
  /** Optional one-line description rendered under the title (task 018) */
  subtitle?: string;
  /** Blurred backdrop image URL (typically the first item's poster) */
  backdropUrl: string;
  /** Whether to show a pinned indicator in the eyebrow */
  pinned?: boolean;
  /** Accessible label for the back button */
  backLabel: string;
  /** Invoked when the back button is pressed */
  onBack: () => void;
  /** Invoked when the edit (pencil) button is pressed; omit to hide it */
  onEdit?: () => void;
  /** Accessible label for the edit button */
  editLabel?: string;
  /** Initials for the "shared by" badge (renders when set) */
  sharedByInitials?: string | null;
  /** Tooltip for the shared-by badge */
  sharedByLabel?: string;
  /** Action buttons rendered in the top-right of the hero */
  actions?: ReactNode;
  /** Meta content (progress ring, stat chips) rendered beside the title */
  meta?: ReactNode;
};

/**
 * DetailHero component
 * Shared hero shell for entity detail pages (collections, rankings): a blurred
 * backdrop, a top bar with a back button + actions, and a body with an
 * eyebrow, title (with optional shared badge + edit), and a meta slot.
 */
export function DetailHero({
  eyebrow,
  title,
  subtitle,
  backdropUrl,
  pinned = false,
  backLabel,
  onBack,
  onEdit,
  editLabel = "Edit",
  sharedByInitials = null,
  sharedByLabel,
  actions,
  meta,
}: DetailHeroProps) {
  return (
    <div className="detail-hero">
      {backdropUrl ? (
        <div
          className="detail-hero__backdrop"
          style={{ backgroundImage: `url(${backdropUrl})` }}
          aria-hidden="true"
        />
      ) : null}
      <div className="detail-hero__scrim" aria-hidden="true" />

      <div className="detail-hero__body">
        <div className="detail-hero__info">
          <div className="detail-hero__eyebrow-row">
            <button
              type="button"
              className="detail-hero__back"
              onClick={onBack}
              aria-label={backLabel}
              title={backLabel}
            >
              <i className="fas fa-arrow-left" aria-hidden="true" />
            </button>
            <div className="detail-hero__eyebrow">
              {pinned && <i className="fas fa-thumbtack" aria-hidden="true" />}
              <span>{eyebrow}</span>
            </div>
          </div>
          <h1 className="detail-hero__title">
            {title}
            {sharedByInitials && (
              <div className="detail-hero__shared-badge" title={sharedByLabel}>
                {sharedByInitials}
              </div>
            )}
            {onEdit && (
              <button
                type="button"
                className="detail-hero__edit"
                onClick={onEdit}
                aria-label={editLabel}
                title={editLabel}
              >
                <i className="fas fa-pen" aria-hidden="true" />
              </button>
            )}
          </h1>
          {subtitle && subtitle.trim() !== "" && (
            <p className="detail-hero__subtitle">{subtitle}</p>
          )}
        </div>

        {(meta || actions) && (
          <div className="detail-hero__aside">
            {actions && <div className="detail-hero__actions">{actions}</div>}
            {meta && <div className="detail-hero__meta">{meta}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
