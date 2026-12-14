import { useMemo } from "react";
import { useNavigate } from "react-router";
import { DetailHero } from "../../../components/detail-hero";
import { ExportMenu, printAction } from "../../../components/export-csv";
import { UI_CONSTANTS } from "../../../constants/ui";
import { TmdbService } from "../../../services/tmdb";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";
import { getUserInitials } from "../../../utils/userInitials";

type RankingDetailHeaderProps = {
  ranking: Ranking;
  onEdit?: () => void;
  onAddItem?: () => void;
  onDelete?: () => void;
  onShare?: () => void;
  onRemoveShared?: () => void;
  onExport?: () => void;
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * RankingDetailHeader component
 * Ranking-specific configuration of the shared DetailHero: ranked/unranked
 * stat chips and ranking actions.
 */
export function RankingDetailHeader({
  ranking,
  onEdit,
  onAddItem,
  onDelete,
  onShare,
  onRemoveShared,
  onExport,
  isShared = false,
  sharedBy = null,
  shareCount = 0,
}: RankingDetailHeaderProps) {
  const navigate = useNavigate();

  /**
   * Ranked/unranked item counts.
   */
  const stats = useMemo(() => {
    const ranked = ranking.items.length;
    const unranked = ranking.unrankedItems?.length ?? 0;
    return { total: ranked + unranked, ranked, unranked };
  }, [ranking.items.length, ranking.unrankedItems]);

  /**
   * Blurred backdrop from the first available poster (ranked, then unranked).
   */
  const backdropUrl = useMemo(() => {
    const candidates = [...ranking.items, ...(ranking.unrankedItems ?? [])];
    const firstWithPoster = candidates.find(
      (item) => item.posterPath != null && item.posterPath.trim() !== ""
    );
    return firstWithPoster
      ? TmdbService.getImageUrl(firstWithPoster.posterPath)
      : "";
  }, [ranking.items, ranking.unrankedItems]);

  const actions = (
    <>
      {onAddItem && (
        <button
          type="button"
          className="detail-hero__action detail-hero__action--primary"
          onClick={onAddItem}
          aria-label="Add item to ranking"
        >
          <i className="fas fa-plus" aria-hidden="true" />
          <span>Add Item</span>
        </button>
      )}
      {onShare && (
        <button
          type="button"
          className="detail-hero__action"
          onClick={onShare}
          aria-label="Share ranking"
        >
          <i className="fas fa-share" aria-hidden="true" />
          <span>Share</span>
          {shareCount > 0 && (
            <span
              className="detail-hero__action-badge"
              aria-label={`Shared with ${shareCount} user${
                shareCount !== 1 ? "s" : ""
              }`}
            >
              {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                : shareCount}
            </span>
          )}
        </button>
      )}
      {onExport && (
        <ExportMenu
          triggerClassName="detail-hero__action"
          ariaLabel="Export ranking"
          items={[
            {
              id: "csv",
              icon: "fas fa-download",
              label: "Export CSV",
              onClick: onExport,
            },
            printAction(),
          ]}
        />
      )}
      {onRemoveShared && (
        <button
          type="button"
          className="detail-hero__action detail-hero__action--danger"
          onClick={onRemoveShared}
          aria-label="Remove shared ranking"
        >
          <i className="fas fa-times" aria-hidden="true" />
          <span>Remove</span>
        </button>
      )}
      {onDelete && (
        <button
          type="button"
          className="detail-hero__action detail-hero__action--danger"
          onClick={onDelete}
          aria-label="Delete ranking"
        >
          <i className="fas fa-trash" aria-hidden="true" />
          <span>Delete</span>
        </button>
      )}
    </>
  );

  const meta =
    stats.total > 0 ? (
      <div className="detail-hero__stats">
        <span className="detail-hero__stat">
          <i className="fas fa-list" aria-hidden="true" />
          {stats.total} {stats.total === 1 ? "title" : "titles"}
        </span>
        {stats.ranked > 0 && (
          <span className="detail-hero__stat detail-hero__stat--watched">
            <i className="fas fa-check" aria-hidden="true" />
            {stats.ranked} ranked
          </span>
        )}
      </div>
    ) : undefined;

  return (
    <DetailHero
      eyebrow="Ranking"
      title={ranking.name}
      backdropUrl={backdropUrl}
      pinned={ranking.pinned}
      backLabel="Back to rankings"
      onBack={() => navigate("/rankings")}
      onEdit={onEdit}
      editLabel="Edit ranking name"
      sharedByInitials={isShared && sharedBy ? getUserInitials(sharedBy) : null}
      sharedByLabel={sharedBy ? `Shared by ${sharedBy.name}` : undefined}
      actions={actions}
      meta={meta}
    />
  );
}
