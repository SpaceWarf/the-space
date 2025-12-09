import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ITEM_STATUS } from "../../../constants";
import { UI_CONSTANTS } from "../../../constants/ui";
import { useLibraryItems } from "../../library";
import { TmdbService } from "../../../services/tmdb";
import type { List } from "../../../state/list";
import "../styles/list-card.scss";

type ListCardProps = {
  list: List;
  onEdit: (list: List) => void;
  onDelete: (listId: string) => void;
  onTogglePin: (listId: string, pinned: boolean) => void;
};

/**
 * ListCard component
 * Displays a simplified view of a list in the masonry layout
 */
const ListCardComponent = function ListCard({ list, onEdit, onDelete, onTogglePin }: ListCardProps) {
  const navigate = useNavigate();
  const { items } = useLibraryItems();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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
   * Gets items from library that match the list's TMDB IDs
   */
  const listItems = useMemo(() => {
    return items.filter((item) => list.tmdbIds.includes(item.tmdbId));
  }, [items, list.tmdbIds]);

  /**
   * Gets watch state statistics
   */
  const stats = useMemo(() => {
    const watched = listItems.filter((item) => item.status === ITEM_STATUS.WATCHED).length;
    const watching = listItems.filter((item) => item.status === ITEM_STATUS.WATCHING).length;
    const toWatch = listItems.filter((item) => item.status === ITEM_STATUS.TO_WATCH).length;
    const completionPercentage =
      list.tmdbIds.length > 0
        ? Math.round((watched / list.tmdbIds.length) * 100)
        : 0;

    return {
      total: list.tmdbIds.length,
      watched,
      watching,
      toWatch,
      notInLibrary: list.tmdbIds.length - listItems.length,
      completionPercentage,
    };
  }, [listItems, list.tmdbIds.length]);

  /**
   * Gets preview items (first N items with posters, sorted alphabetically)
   */
  const previewItems = useMemo(() => {
    return listItems
      .filter((item) => item.posterPath != null && item.posterPath.trim() !== "")
      .sort((a, b) => a.title.localeCompare(b.title))
      .slice(0, UI_CONSTANTS.PREVIEW_ITEMS_COUNT)
      .map((item) => {
        const posterUrl = TmdbService.getImageUrl(item.posterPath);
        return {
          ...item,
          posterUrl,
        };
      })
      .filter((item) => item.posterUrl && item.posterUrl.trim() !== "");
  }, [listItems]);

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
    onEdit(list);
  };

  /**
   * Handles delete action
   */
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    onDelete(list.id);
  };

  /**
   * Handles pin/unpin action
   */
  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    onTogglePin(list.id, !list.pinned);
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
        </div>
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
              <button
                type="button"
                className="list-card__menu-item"
                onClick={handleTogglePin}
              >
                <i className={list.pinned ? "fas fa-thumbtack" : "far fa-thumbtack"} />
                <span>{list.pinned ? "Unpin" : "Pin"}</span>
              </button>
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
            </div>
          )}
        </div>
      </div>

      <div className="list-card__preview">
        {previewItems.length > 0 ? (
          <div className="list-card__preview-grid">
            {previewItems.map((item) => (
              <div key={item.id} className="list-card__preview-item">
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
            {list.tmdbIds.length > UI_CONSTANTS.PREVIEW_ITEMS_COUNT && (
              <div className="list-card__preview-more">
                +{list.tmdbIds.length - UI_CONSTANTS.PREVIEW_ITEMS_COUNT}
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
          {stats.notInLibrary > 0 && (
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

