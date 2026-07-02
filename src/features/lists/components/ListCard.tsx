import React, { useContext, useMemo } from "react";
import { useNavigate } from "react-router";
import {
  EntityCard,
  type CardMenuItem,
  type EntityCardPreviewItem,
} from "../../../components/entity-card";
import { ITEM_STATUS } from "../../../constants";
import { UI_CONSTANTS } from "../../../constants/ui";
import { DataContext } from "../../../contexts/DataContext";
import { useLibraryItems } from "../../library";
import { TmdbService } from "../../../services/tmdb";
import type { List } from "../../../state/list";
import type { User } from "../../../state/user";
import { getUserInitials } from "../../../utils/userInitials";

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

  /**
   * Whether the current user owns this collection.
   */
  const isOwned = useMemo(
    () => !isShared && list.userId === userData?.id,
    [isShared, list.userId, userData?.id]
  );

  /**
   * Library items that belong to this collection (matched by TMDB id).
   */
  const listItems = useMemo(() => {
    const listTmdbIds = new Set(list.items.map((item) => item.tmdbId));
    return items.filter((item) => listTmdbIds.has(item.tmdbId));
  }, [items, list.items]);

  /**
   * Watch-state statistics for the collection.
   */
  const stats = useMemo(() => {
    const watched = listItems.filter(
      (item) => item.status === ITEM_STATUS.WATCHED
    ).length;
    const watching = listItems.filter(
      (item) => item.status === ITEM_STATUS.WATCHING
    ).length;
    const completionPercentage =
      list.items.length > 0
        ? Math.round((watched / list.items.length) * 100)
        : 0;
    return {
      total: list.items.length,
      watched,
      watching,
      notInLibrary: list.items.length - listItems.length,
      completionPercentage,
    };
  }, [listItems, list.items.length]);

  /**
   * Preview posters (poster-bearing items, alphabetical) with watch-status badges.
   */
  const previewItems = useMemo<EntityCardPreviewItem[]>(() => {
    return list.items
      .filter(
        (item) => item.posterPath != null && item.posterPath.trim() !== ""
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

  const statsContent = (
    <>
      <div className="entity-card__stats-main">
        <div className="entity-card__completion">
          <div className="entity-card__completion-bar">
            <div
              className="entity-card__completion-fill"
              style={{ width: `${stats.completionPercentage}%` }}
            />
          </div>
          <span className="entity-card__completion-text">
            {stats.completionPercentage}%
          </span>
        </div>
      </div>
      <div className="entity-card__stats-details">
        <span
          className="entity-card__stat-item"
          title={`${stats.total} ${stats.total === 1 ? "title" : "titles"}`}
        >
          <i className="fas fa-list" aria-hidden="true" />
          {stats.total}
        </span>
        {stats.watched > 0 && (
          <span
            className="entity-card__stat-item entity-card__stat-item--watched"
            title={`${stats.watched} watched`}
          >
            <i className="fas fa-check" aria-hidden="true" />
            {stats.watched}
          </span>
        )}
        {stats.watching > 0 && (
          <span
            className="entity-card__stat-item entity-card__stat-item--watching"
            title={`${stats.watching} watching`}
          >
            <i className="fas fa-play" aria-hidden="true" />
            {stats.watching}
          </span>
        )}
        {!isShared && stats.notInLibrary > 0 && (
          <span
            className="entity-card__stat-item entity-card__stat-item--warning"
            title={`${stats.notInLibrary} not in library`}
          >
            <i className="fas fa-exclamation-triangle" aria-hidden="true" />
            {stats.notInLibrary}
          </span>
        )}
      </div>
    </>
  );

  return (
    <EntityCard
      title={list.name}
      pinned={list.pinned}
      sharedByInitials={isShared && sharedBy ? getUserInitials(sharedBy) : null}
      sharedByLabel={sharedBy ? `Shared by ${sharedBy.name}` : undefined}
      shareCount={shareCount}
      onShareClick={
        isOwned && onShare ? () => onShare(list) : undefined
      }
      menuItems={menuItems}
      menuAriaLabel="Collection options"
      previewItems={previewItems}
      totalItems={list.items.length}
      stats={statsContent}
      onOpen={() => navigate(`/collections/${list.id}`)}
    />
  );
};

/**
 * Memoized ListCard component to prevent unnecessary re-renders
 */
export const ListCard = React.memo(ListCardComponent);
