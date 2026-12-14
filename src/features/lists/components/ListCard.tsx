import React, { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  buildExportFilename,
  ExportCsvModal,
  ITEM_EXPORT_COLUMNS,
} from "../../../components/export-csv";
import {
  EntityCard,
  type CardMenuItem,
  type EntityCardPreviewItem,
} from "../../../components/entity-card";
import { ITEM_STATUS } from "../../../constants";
import { UI_CONSTANTS } from "../../../constants/ui";
import { DataContext } from "../../../contexts/DataContext";
import { TmdbService } from "../../../services/tmdb";
import { listItemMatchesItem, type List } from "../../../state/list";
import {
  buildLibraryItemMap,
  enrichWithLibrary,
} from "../../../state/mediaDisplay";
import type { User } from "../../../state/user";
import { getUserInitials } from "../../../utils/userInitials";
import { useLibraryItems } from "../../library";

type ListCardProps = {
  list: List;
  onEdit?: (list: List) => void;
  onDelete?: (listId: string) => void;
  onTogglePin?: (listId: string, pinned: boolean) => void;
  onShare?: (list: List) => void;
  onRemoveShared?: (listId: string) => void;
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * ListCard component
 * A collection summary card. Computes preview posters, completion stats, and
 * menu actions, then delegates rendering to the shared EntityCard.
 */
const ListCardComponent = function ListCard({
  list,
  onEdit,
  onDelete,
  onTogglePin,
  onShare,
  onRemoveShared,
  isShared = false,
  sharedBy = null,
  shareCount = 0,
}: ListCardProps) {
  const navigate = useNavigate();
  const { items } = useLibraryItems();
  const { userData } = useContext(DataContext);
  const [isExportOpen, setIsExportOpen] = useState(false);

  /**
   * Whether the current user owns this collection.
   */
  const isOwned = useMemo(
    () => !isShared && list.userId === userData?.id,
    [isShared, list.userId, userData?.id],
  );

  /**
   * Library items that belong to this collection, matched by full identity
   * (tmdbId, plus seasonNumber for TV) so a collection containing season 1 of a
   * show doesn't pull in every season of that show.
   */
  const listItems = useMemo(() => {
    return items.filter((item) =>
      list.items.some((entry) => listItemMatchesItem(entry, item))
    );
  }, [items, list.items]);

  /**
   * How many collection entries have at least one matching library item. Counted
   * per entry (not per library item) so the not-in-library subtraction below
   * stays correct when one entry matches multiple library items.
   */
  const matchedEntryCount = useMemo(() => {
    return list.items.filter((entry) =>
      items.some((item) => listItemMatchesItem(entry, item))
    ).length;
  }, [items, list.items]);

  /**
   * Watch-state statistics for the collection.
   */
  const stats = useMemo(() => {
    const watched = listItems.filter(
      (item) => item.status === ITEM_STATUS.WATCHED,
    ).length;
    const watching = listItems.filter(
      (item) => item.status === ITEM_STATUS.WATCHING,
    ).length;
    const completionPercentage =
      list.items.length > 0
        ? Math.round((watched / list.items.length) * 100)
        : 0;
    return {
      total: list.items.length,
      watched,
      watching,
      notInLibrary: list.items.length - matchedEntryCount,
      completionPercentage,
    };
  }, [listItems, list.items.length, matchedEntryCount]);

  /**
   * Preview posters (poster-bearing items, alphabetical) with watch-status badges.
   */
  const previewItems = useMemo<EntityCardPreviewItem[]>(() => {
    return list.items
      .filter(
        (item) => item.posterPath != null && item.posterPath.trim() !== "",
      )
      .sort((a, b) => a.title.localeCompare(b.title))
      .slice(0, UI_CONSTANTS.PREVIEW_ITEMS_COUNT)
      .map((item) => {
        const libraryItem = listItems.find((libItem) => {
          if (libItem.tmdbId !== item.tmdbId) {
            return false;
          }
          if (item.mediaType === "tv") {
            return libItem.seasonNumber === item.seasonNumber;
          }
          return true;
        });
        const key =
          item.mediaType === "tv" && item.seasonNumber !== undefined
            ? `${item.tmdbId}-${item.seasonNumber}`
            : `${item.tmdbId}`;
        const badge =
          libraryItem?.status === ITEM_STATUS.WATCHED ? (
            <div className="entity-card__preview-badge entity-card__preview-badge--watched">
              <i className="fas fa-check" aria-hidden="true" />
            </div>
          ) : libraryItem?.status === ITEM_STATUS.WATCHING ? (
            <div className="entity-card__preview-badge entity-card__preview-badge--watching">
              <i className="fas fa-play" aria-hidden="true" />
            </div>
          ) : undefined;
        return {
          key,
          title: item.title,
          posterUrl: TmdbService.getImageUrl(item.posterPath),
          badge,
        };
      })
      .filter((preview) => preview.posterUrl.trim() !== "");
  }, [list.items, listItems]);

  /**
   * Rows for the CSV export (024): one per collection entry, in collection
   * order. Library items are preferred where one matches (carrying real watch
   * status); otherwise a metadata-derived display item fills in.
   */
  const exportRows = useMemo(() => {
    const map = buildLibraryItemMap(items);
    return list.items.map((metadata) => enrichWithLibrary(metadata, map));
  }, [items, list.items]);

  /**
   * Overflow menu actions based on ownership.
   */
  const menuItems = useMemo<CardMenuItem[]>(() => {
    const menu: CardMenuItem[] = [];
    if (isOwned) {
      if (onTogglePin) {
        menu.push({
          id: "pin",
          icon: list.pinned ? "fas fa-thumbtack" : "far fa-thumbtack",
          label: list.pinned ? "Unpin" : "Pin",
          onClick: (e) => {
            e.stopPropagation();
            onTogglePin(list.id, !list.pinned);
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
            onShare(list);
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
            onEdit(list);
          },
        });
      }
    }
    // CSV export (024): available on every collection card, owned or shared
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
            onDelete(list.id);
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
          onRemoveShared(list.id);
        },
      });
    }
    return menu;
  }, [
    isOwned,
    isShared,
    list,
    shareCount,
    onTogglePin,
    onShare,
    onEdit,
    onDelete,
    onRemoveShared,
  ]);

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
    if (stats.watched > 0) {
      parts.push({
        display: `${stats.watched}`,
        icon: "fas fa-check",
        title: `${stats.watched} watched`,
        className: "entity-card__stat-item--watched",
      });
    }
    if (stats.watching > 0) {
      parts.push({
        display: `${stats.watching}`,
        icon: "fas fa-play",
        title: `${stats.watching} watching`,
        className: "entity-card__stat-item--watching",
      });
    }
    if (!isShared && stats.notInLibrary > 0) {
      parts.push({
        display: `${stats.notInLibrary}`,
        icon: "fas fa-exclamation-triangle",
        title: `${stats.notInLibrary} not in library`,
        className: "entity-card__stat-item--warning",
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
  }, [stats, isShared]);

  return (
    <>
      <EntityCard
        title={list.name}
        description={list.description}
        pinned={list.pinned}
        sharedByInitials={isShared && sharedBy ? getUserInitials(sharedBy) : null}
        sharedByLabel={sharedBy ? `Shared by ${sharedBy.name}` : undefined}
        shareCount={shareCount}
        onShareClick={isOwned && onShare ? () => onShare(list) : undefined}
        menuItems={menuItems}
        menuAriaLabel="Collection options"
        previewItems={previewItems}
        totalItems={list.items.length}
        stats={statsInline}
        onOpen={() => navigate(`/collections/${list.id}`)}
      />
      <ExportCsvModal
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        title="Export Collection"
        columns={ITEM_EXPORT_COLUMNS}
        rows={exportRows}
        filename={buildExportFilename("collection", list.name)}
        storageKey="space.export.columns.collection"
      />
    </>
  );
};

/**
 * Memoized ListCard component to prevent unnecessary re-renders
 */
export const ListCard = React.memo(ListCardComponent);
