import React, { type ReactNode, type KeyboardEvent } from "react";
import { UI_CONSTANTS } from "../../constants/ui";
import { CardMenu, type CardMenuItem } from "./CardMenu";
import "./entity-card.scss";

/**
 * A single poster shown in the card's mosaic preview.
 */
export type EntityCardPreviewItem = {
  /** Stable key */
  key: string;
  /** Fully-resolved poster image URL */
  posterUrl: string;
  /** Accessible title for the poster */
  title: string;
  /** Optional overlay badge (watch-status icon, rank number, etc.) */
  badge?: ReactNode;
};

type EntityCardProps = {
  /** Card title (collection or ranking name) */
  title: string;
  /** Optional one-line description rendered under the title (truncated, tooltip on hover) */
  description?: string;
  /** Whether the entity is pinned (shows a pin icon) */
  pinned?: boolean;
  /** Initials of the user who shared this entity (renders a shared badge) */
  sharedByInitials?: string | null;
  /** Tooltip for the shared badge (e.g. "Shared by Alex") */
  sharedByLabel?: string;
  /**
   * Short visible label naming an entity's origin (e.g. "from Alice") for
   * recipient copies. Rendered as a chip in the title group; callers that use
   * it typically suppress the initials badge so the two never stack.
   */
  originLabel?: string;
  /** Number of users this entity is shared with (owner view) */
  shareCount?: number;
  /** Invoked when the inline share-count button is clicked (owner view) */
  onShareClick?: (e: React.MouseEvent) => void;
  /** Overflow menu actions */
  menuItems: CardMenuItem[];
  /** Accessible label for the overflow menu trigger */
  menuAriaLabel: string;
  /** Preview posters (already limited to the preview count by the caller) */
  previewItems: EntityCardPreviewItem[];
  /** Total item count (used to render the "+N" overflow indicator) */
  totalItems: number;
  /** Label shown when there are no preview items */
  emptyLabel?: string;
  /** Stats rendered as a frosted-glass overlay on the mosaic bottom-left */
  stats: ReactNode;
  /** Invoked when the card is activated */
  onOpen: () => void;
};

/**
 * EntityCard component
 * Shared summary card for collections and rankings: a header (pin, title,
 * shared badge, share button, overflow menu), a poster-mosaic preview, and a
 * stats footer. Consumers supply preview items, stats, and menu actions.
 */
const EntityCardComponent = function EntityCard({
  title,
  description,
  pinned = false,
  sharedByInitials = null,
  sharedByLabel,
  originLabel,
  shareCount = 0,
  onShareClick,
  menuItems,
  menuAriaLabel,
  previewItems,
  totalItems,
  emptyLabel = "No items yet",
  stats,
  onOpen,
}: EntityCardProps) {
  const overflowCount = totalItems - previewItems.length;

  /**
   * Handles keyboard activation of the card.
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <div
      className="entity-card"
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label={title}
    >
      <div className="entity-card__mosaic">
        {previewItems.length > 0 ? (
          previewItems.map((previewItem, index) => {
            const isLast = index === previewItems.length - 1;
            return (
              <div key={previewItem.key} className="entity-card__mosaic-item">
                <img
                  src={previewItem.posterUrl}
                  alt={previewItem.title}
                  className="entity-card__mosaic-image"
                  loading="lazy"
                />
                {previewItem.badge}
                {isLast && overflowCount > 0 && (
                  <div className="entity-card__mosaic-more">+{overflowCount}</div>
                )}
              </div>
            );
          })
        ) : (
          <div
            className="entity-card__mosaic-empty"
            title={emptyLabel}
            aria-label={emptyLabel}
          >
            <i className="fas fa-film" aria-hidden="true" />
          </div>
        )}

        {/* Bottom gradient scrim */}
        <div className="entity-card__scrim" />

        {/* Title + stats overlaid on the scrim (title first, stats below) */}
        <div className="entity-card__scrim-content">
          <div className="entity-card__title-group">
            {pinned && (
              <i
                className="fas fa-thumbtack entity-card__pin-icon"
                aria-hidden="true"
              />
            )}
            <h3 className="entity-card__title" title={title}>
              {title}
            </h3>
            {sharedByInitials && (
              <div className="entity-card__shared-badge" title={sharedByLabel}>
                {sharedByInitials}
              </div>
            )}
            {originLabel && (
              <span className="entity-card__origin-chip">{originLabel}</span>
            )}
          </div>
          {description && description.trim() !== "" && (
            <p className="entity-card__description" title={description}>
              {description}
            </p>
          )}
          <div className="entity-card__stats-inline">
            {stats}
          </div>
        </div>
      </div>

      <div className="entity-card__actions">
        {onShareClick && shareCount > 0 && (
          <button
            type="button"
            className="entity-card__share-button"
            onClick={(e) => {
              e.stopPropagation();
              onShareClick(e);
            }}
            aria-label={`Share (shared with ${shareCount} user${
              shareCount !== 1 ? "s" : ""
            })`}
            title={`Shared with ${shareCount} user${
              shareCount !== 1 ? "s" : ""
            }`}
          >
            <i className="fas fa-share" aria-hidden="true" />
            <span className="entity-card__share-count">
              {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                : shareCount}
            </span>
          </button>
        )}
        <CardMenu items={menuItems} ariaLabel={menuAriaLabel} />
      </div>
    </div>
  );
};

/**
 * Memoized EntityCard to prevent unnecessary re-renders.
 */
export const EntityCard = React.memo(EntityCardComponent);
