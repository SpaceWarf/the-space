import React, { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  buildExportFilename,
  ExportCsvModal,
  RANKING_EXPORT_COLUMNS,
} from "../../../components/export-csv";
import {
  EntityCard,
  type CardMenuItem,
  type EntityCardPreviewItem,
} from "../../../components/entity-card";
import { UI_CONSTANTS } from "../../../constants/ui";
import { DataContext } from "../../../contexts/DataContext";
import { useLibraryItems } from "../../library";
import { TmdbService } from "../../../services/tmdb";
import {
  buildLibraryItemMap,
  enrichWithLibrary,
} from "../../../state/mediaDisplay";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";
import { getUserInitials } from "../../../utils/userInitials";

type RankingCardProps = {
  ranking: Ranking;
  onEdit?: (ranking: Ranking) => void;
  onDelete?: (rankingId: string) => void;
  onTogglePin?: (rankingId: string, pinned: boolean) => void;
  onShare?: (ranking: Ranking) => void;
  onRemoveShared?: (rankingId: string) => void;
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
  /**
   * For recipient copies (rankings with a `parentRankingId`): a short visible
   * label naming the origin (e.g. "from Alice"), rendered as a chip instead of
   * the shared-by initials badge so a copy is distinguishable from the
   * owner's original card in the hub (022).
   */
  originLabel?: string;
};

/**
 * RankingCard component
 * A ranking summary card. Computes preview posters (ranked first, with rank
 * badges), ranked/unranked stats, and menu actions, then delegates rendering
 * to the shared EntityCard.
 */
const RankingCardComponent = function RankingCard({
  ranking,
  onEdit,
  onDelete,
  onTogglePin,
  onShare,
  onRemoveShared,
  isShared = false,
  sharedBy = null,
  shareCount = 0,
  originLabel,
}: RankingCardProps) {
  const navigate = useNavigate();
  const { items } = useLibraryItems();
  const { userData } = useContext(DataContext);
  const [isExportOpen, setIsExportOpen] = useState(false);

  /**
   * Whether the current user owns this ranking.
   */
  const isOwned = useMemo(
    () => !isShared && ranking.userId === userData?.id,
    [isShared, ranking.userId, userData?.id]
  );

  /**
   * Preview posters: ranked items first (carrying their rank), then unranked
   * items to fill up to the preview count.
   */
  const previewItems = useMemo<EntityCardPreviewItem[]>(() => {
    const map = buildLibraryItemMap(items);
    const hasPoster = (posterPath: string | null): boolean =>
      posterPath != null && posterPath.trim() !== "";

    const ranked: EntityCardPreviewItem[] = ranking.items
      .filter((metadata) => hasPoster(metadata.posterPath))
      .slice(0, UI_CONSTANTS.PREVIEW_ITEMS_COUNT)
      .map((metadata, index) => {
        const display = enrichWithLibrary(metadata, map);
        return {
          key: display.id,
          title: display.title,
          posterUrl: TmdbService.getImageUrl(display.posterPath),
          badge: (
            <div className="entity-card__preview-rank">{index + 1}</div>
          ),
        };
      });

    if (ranked.length >= UI_CONSTANTS.PREVIEW_ITEMS_COUNT) {
      return ranked;
    }

    const remaining = UI_CONSTANTS.PREVIEW_ITEMS_COUNT - ranked.length;
    const unranked: EntityCardPreviewItem[] = (ranking.unrankedItems ?? [])
      .filter((metadata) => hasPoster(metadata.posterPath))
      .slice(0, remaining)
      .map((metadata) => {
        const display = enrichWithLibrary(metadata, map);
        return {
          key: display.id,
          title: display.title,
          posterUrl: TmdbService.getImageUrl(display.posterPath),
        };
      });

    return [...ranked, ...unranked];
  }, [items, ranking.items, ranking.unrankedItems]);

  /**
   * Rows for the CSV export (024): the ranked items in ranking order, each
   * carrying its 1-based rank. Library items are preferred where one matches;
   * otherwise a metadata-derived display item fills in. Unranked items are
   * not part of the ranking's order, so they are not exported.
   */
  const exportRows = useMemo(() => {
    const map = buildLibraryItemMap(items);
    return ranking.items.map((metadata, index) => ({
      ...enrichWithLibrary(metadata, map),
      rank: index + 1,
    }));
  }, [items, ranking.items]);

  /**
   * Ranked/unranked item counts (still needed for inline stats).
   */
  const stats = useMemo(
    () => ({
      total: ranking.items.length + (ranking.unrankedItems?.length ?? 0),
      ranked: ranking.items.length,
      unranked: ranking.unrankedItems?.length ?? 0,
    }),
    [ranking.items.length, ranking.unrankedItems]
  );

  /**
   * Simple inline stats for the overlay display (icon + count).
   */
  const statsInline = useMemo(() => {
    const parts: Array<{
      display: string;
      icon: string;
      className?: string;
      title: string;
    }> = [
      {
        display: `${stats.total} ${stats.total === 1 ? "title" : "titles"}`,
        icon: "fas fa-list",
        title: `${stats.total} ${stats.total === 1 ? "title" : "titles"}`,
      },
    ];
    if (stats.ranked > 0) {
      parts.push({
        display: `${stats.ranked}`,
        icon: "fas fa-check",
        title: `${stats.ranked} ranked`,
        className: "entity-card__stat-item--watched",
      });
    }
    return parts.map((part, i) => (
      <span
        key={i}
        className={`entity-card__stat-item${part.className ? ` ${part.className}` : ""}`}
        title={part.title}
      >
        <i className={part.icon} aria-hidden="true" />
        {part.display}
      </span>
    ));
  }, [stats]);

  /**
   * Overflow menu actions based on ownership.
   */
  const menuItems = useMemo<CardMenuItem[]>(() => {
    const menu: CardMenuItem[] = [];
    if (isOwned) {
      if (onTogglePin) {
        menu.push({
          id: "pin",
          icon: ranking.pinned ? "fas fa-thumbtack" : "far fa-thumbtack",
          label: ranking.pinned ? "Unpin" : "Pin",
          onClick: (e) => {
            e.stopPropagation();
            onTogglePin(ranking.id, !ranking.pinned);
          },
        });
      }
      if (onShare) {
        menu.push({
          id: "share",
          icon: "fas fa-share",
          label: "Share",
          badge: shareCount,
          onClick: (e) => {
            e.stopPropagation();
            onShare(ranking);
          },
        });
      }
      if (onEdit) {
        menu.push({
          id: "edit",
          icon: "fas fa-pen",
          label: "Edit",
          onClick: (e) => {
            e.stopPropagation();
            onEdit(ranking);
          },
        });
      }
    }
    // CSV export (024): available on every ranking card, owned or shared
    // (a read-only export), placed before the destructive actions.
    menu.push({
      id: "export",
      icon: "fas fa-download",
      label: "Export CSV",
      onClick: (e) => {
        e.stopPropagation();
        setIsExportOpen(true);
      },
    });
    if (isOwned) {
      if (onDelete) {
        menu.push({
          id: "delete",
          icon: "fas fa-trash",
          label: "Delete",
          danger: true,
          onClick: (e) => {
            e.stopPropagation();
            onDelete(ranking.id);
          },
        });
      }
    }
    if (isShared && onRemoveShared) {
      menu.push({
        id: "remove",
        icon: "fas fa-times",
        label: "Remove",
        danger: true,
        onClick: (e) => {
          e.stopPropagation();
          onRemoveShared(ranking.id);
        },
      });
    }
    return menu;
  }, [
    isOwned,
    isShared,
    ranking,
    shareCount,
    onTogglePin,
    onShare,
    onEdit,
    onDelete,
    onRemoveShared,
  ]);

  return (
    <>
      <EntityCard
        title={ranking.name}
        pinned={ranking.pinned}
        sharedByInitials={
          isShared && sharedBy && !originLabel ? getUserInitials(sharedBy) : null
        }
        sharedByLabel={sharedBy ? `Shared by ${sharedBy.name}` : undefined}
        originLabel={originLabel}
        shareCount={shareCount}
        onShareClick={isOwned && onShare ? () => onShare(ranking) : undefined}
        menuItems={menuItems}
        menuAriaLabel="Ranking options"
        previewItems={previewItems}
        totalItems={stats.total}
        stats={statsInline}
        onOpen={() => navigate(`/rankings/${ranking.id}`)}
      />
      <ExportCsvModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        title="Export Ranking"
        columns={RANKING_EXPORT_COLUMNS}
        rows={exportRows}
        filename={buildExportFilename("ranking", ranking.name)}
        storageKey="space.export.columns.ranking"
      />
    </>
  );
};

/**
 * Memoized RankingCard component to prevent unnecessary re-renders
 */
export const RankingCard = React.memo(RankingCardComponent);
