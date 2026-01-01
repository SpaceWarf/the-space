import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ITEM_STATUS } from "../../../constants";
import { UI_CONSTANTS } from "../../../constants/ui";
import { DataContext } from "../../../contexts/DataContext";
import { useLibraryItems } from "../../library";
import { TmdbService } from "../../../services/tmdb";
import type { List } from "../../../state/list";
import type { User } from "../../../state/user";
import "../styles/list-card.scss";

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
 * Displays a simplified view of a list in the masonry layout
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
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  /**
   * Determines if this list is owned by the current user
   */
  const isOwned = useMemo(() => {
    return !isShared && list.userId === userData?.id;
  }, [isShared, list.userId, userData?.id]);

  /**
   * Gets user initials for display
   */
  const getUserInitials = (user: User | null): string => {
    if (!user?.name) {
      return "U";
    }
    const name = user.name.trim();
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  /**
   * Closes menu when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    if (isMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isMenuOpen]);

  /**
   * Gets items from library that match the list's items
   */
  const listItems = useMemo(() => {
    const listTmdbIds = new Set(list.items.map((item) => item.tmdbId));
    return items.filter((item) => listTmdbIds.has(item.tmdbId));
  }, [items, list.items]);

  /**
   * Gets watch state statistics
   */
  const stats = useMemo(() => {
    const watched = listItems.filter((item) => item.status === ITEM_STATUS.WATCHED).length;
    const watching = listItems.filter((item) => item.status === ITEM_STATUS.WATCHING).length;
    const toWatch = listItems.filter((item) => item.status === ITEM_STATUS.TO_WATCH).length;
    const completionPercentage =
      list.items.length > 0
        ? Math.round((watched / list.items.length) * 100)
        : 0;

    return {
      total: list.items.length,
      watched,
      watching,
      toWatch,
      notInLibrary: list.items.length - listItems.length,
      completionPercentage,
    };
  }, [listItems, list.items.length]);

  /**
   * Gets preview items (first N items with posters, sorted alphabetically)
   * Uses posterPath from the collection's saved metadata
   */
  const previewItems = useMemo(() => {
    // Use list.items directly (saved metadata) instead of looking up from library
    return list.items
      .filter((item) => item.posterPath != null && item.posterPath.trim() !== "")
      .sort((a, b) => a.title.localeCompare(b.title))
      .slice(0, UI_CONSTANTS.PREVIEW_ITEMS_COUNT)
      .map((item) => {
        const posterUrl = TmdbService.getImageUrl(item.posterPath);
        // Try to find matching item in library for status badges
        // For TV shows, match by both tmdbId and seasonNumber
        const libraryItem = listItems.find((libItem) => {
          if (libItem.tmdbId !== item.tmdbId) {
            return false;
          }
          // For TV shows, must also match seasonNumber
          if (item.mediaType === "tv") {
            return libItem.seasonNumber === item.seasonNumber;
          }
          // For movies, tmdbId match is sufficient
          return true;
        });
        // Create unique key: for TV shows include seasonNumber, for movies just tmdbId
        const uniqueKey =
          item.mediaType === "tv" && item.seasonNumber !== undefined
            ? `${item.tmdbId}-${item.seasonNumber}`
            : `${item.tmdbId}`;
        return {
          uniqueKey,
          tmdbId: item.tmdbId,
          title: item.title,
          posterUrl,
          status: libraryItem?.status,
        };
      })
      .filter((item) => item.posterUrl && item.posterUrl.trim() !== "");
  }, [list.items, listItems]);

  /**
   * Handles clicking on the list card
   */
  const handleClick = () => {
    navigate(`/collections/${list.id}`);
  };

  /**
   * Handles edit action
   */
  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    if (onEdit) {
      onEdit(list);
    }
  };

  /**
   * Handles delete action
   */
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    if (onDelete) {
      onDelete(list.id);
    }
  };

  /**
   * Handles pin/unpin action
   */
  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    if (onTogglePin) {
      onTogglePin(list.id, !list.pinned);
    }
  };

  /**
   * Handles share action
   */
  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Only close menu if it was open (when called from menu item)
    if (isMenuOpen) {
      setIsMenuOpen(false);
    }
    if (onShare) {
      onShare(list);
    }
  };

  /**
   * Handles remove shared list action
   */
  const handleRemoveShared = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    if (onRemoveShared) {
      onRemoveShared(list.id);
    }
  };

  return (
    <div className="list-card" onClick={handleClick}>
      <div className="list-card__header">
        <div className="list-card__title-group">
          {list.pinned && (
            <i className="fas fa-thumbtack list-card__pin-icon" />
          )}
          <h3 className="list-card__title" title={list.name}>
            {list.name}
          </h3>
          {isShared && sharedBy && (
            <div className="list-card__shared-badge" title={`Shared by ${sharedBy.name}`}>
              {getUserInitials(sharedBy)}
            </div>
          )}
        </div>
        <div className="list-card__actions">
          {isOwned && onShare && shareCount > 0 && (
            <button
              type="button"
              className="list-card__share-button"
              onClick={(e) => {
                e.stopPropagation();
                handleShare(e);
              }}
              aria-label={`Share collection (shared with ${shareCount} user${shareCount !== 1 ? "s" : ""})`}
              title={`Share collection (shared with ${shareCount} user${shareCount !== 1 ? "s" : ""})`}
            >
              <i className="fas fa-share" />
              <span className="list-card__share-count" aria-label={`Shared with ${shareCount} user${shareCount !== 1 ? "s" : ""}`}>
                {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                  ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                  : shareCount}
              </span>
            </button>
          )}
          <div className="list-card__menu" ref={menuRef}>
            <button
              type="button"
              className="list-card__menu-button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMenuOpen(!isMenuOpen);
              }}
              aria-label="List options"
              title="List options"
            >
              <i className="fas fa-ellipsis-v" />
            </button>
          {isMenuOpen && (
            <div className="list-card__menu-dropdown">
              {isOwned && (
                <>
                  <button
                    type="button"
                    className="list-card__menu-item"
                    onClick={handleTogglePin}
                  >
                    <i className={list.pinned ? "fas fa-thumbtack" : "far fa-thumbtack"} />
                    <span>{list.pinned ? "Unpin" : "Pin"}</span>
                  </button>
                  {onShare && (
                    <button
                      type="button"
                      className="list-card__menu-item"
                      onClick={handleShare}
                    >
                      <i className="fas fa-share" />
                      <span>Share</span>
                      {shareCount > 0 && (
                        <span className="list-card__share-badge" aria-label={`Shared with ${shareCount} user${shareCount !== 1 ? "s" : ""}`}>
                          {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                            ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                            : shareCount}
                        </span>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    className="list-card__menu-item"
                    onClick={handleEdit}
                  >
                    <i className="fas fa-pen" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    className="list-card__menu-item list-card__menu-item--danger"
                    onClick={handleDelete}
                  >
                    <i className="fas fa-trash" />
                    <span>Delete</span>
                  </button>
                </>
              )}
              {isShared && onRemoveShared && (
                <button
                  type="button"
                  className="list-card__menu-item list-card__menu-item--danger"
                  onClick={handleRemoveShared}
                >
                  <i className="fas fa-times" />
                  <span>Remove</span>
                </button>
              )}
            </div>
          )}
          </div>
        </div>
      </div>

      <div className="list-card__preview">
        {previewItems.length > 0 ? (
          <div className="list-card__preview-grid">
            {previewItems.map((item) => (
              <div key={item.uniqueKey} className="list-card__preview-item">
                <img
                  src={item.posterUrl}
                  alt={item.title}
                  className="list-card__preview-image"
                />
                {item.status === ITEM_STATUS.WATCHED && (
                  <div className="list-card__preview-badge list-card__preview-badge--watched">
                    <i className="fas fa-check" />
                  </div>
                )}
                {item.status === ITEM_STATUS.WATCHING && (
                  <div className="list-card__preview-badge list-card__preview-badge--watching">
                    <i className="fas fa-play" />
                  </div>
                )}
              </div>
            ))}
            {list.items.length > UI_CONSTANTS.PREVIEW_ITEMS_COUNT && (
              <div className="list-card__preview-more">
                +{list.items.length - UI_CONSTANTS.PREVIEW_ITEMS_COUNT}
              </div>
            )}
          </div>
        ) : (
          <div className="list-card__preview-empty">No items yet</div>
        )}
      </div>

      <div className="list-card__stats">
        <div className="list-card__stats-main">
          <div className="list-card__completion">
            <div className="list-card__completion-bar">
              <div
                className="list-card__completion-fill"
                style={{ width: `${stats.completionPercentage}%` }}
              />
            </div>
            <span className="list-card__completion-text">
              {stats.completionPercentage}%
            </span>
          </div>
        </div>
        <div className="list-card__stats-details">
          <span className="list-card__stat-item">
            <i className="fas fa-list" />
            {stats.total}
          </span>
          {stats.watched > 0 && (
            <span className="list-card__stat-item list-card__stat-item--watched">
              <i className="fas fa-check" />
              {stats.watched}
            </span>
          )}
          {stats.watching > 0 && (
            <span className="list-card__stat-item list-card__stat-item--watching">
              <i className="fas fa-play" />
              {stats.watching}
            </span>
          )}
          {!isShared && stats.notInLibrary > 0 && (
            <span className="list-card__stat-item list-card__stat-item--warning">
              <i className="fas fa-exclamation-triangle" />
              {stats.notInLibrary}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Memoized ListCard component to prevent unnecessary re-renders
 */
export const ListCard = React.memo(ListCardComponent);

