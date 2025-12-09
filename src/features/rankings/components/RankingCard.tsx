import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { UI_CONSTANTS } from "../../../constants/ui";
import { useLibraryItems } from "../../library";
import { TmdbService } from "../../../services/tmdb";
import type { Ranking } from "../../../state/ranking";
import "../styles/ranking-card.scss";

type RankingCardProps = {
  ranking: Ranking;
  onEdit: (ranking: Ranking) => void;
  onDelete: (rankingId: string) => void;
  onTogglePin: (rankingId: string, pinned: boolean) => void;
};

/**
 * RankingCard component
 * Displays a simplified view of a ranking in the masonry layout
 */
const RankingCardComponent = function RankingCard({
  ranking,
  onEdit,
  onDelete,
  onTogglePin,
}: RankingCardProps) {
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
   * Gets items from library that match the ranking's TMDB IDs (in order)
   */
  const rankedItems = useMemo(() => {
    const itemMap = new Map(items.map((item) => [item.tmdbId, item]));
    return ranking.tmdbIds
      .map((tmdbId) => itemMap.get(tmdbId))
      .filter((item): item is typeof items[0] => item !== undefined);
  }, [items, ranking.tmdbIds]);

  /**
   * Gets unranked items (items in the ranking but not yet ranked)
   * Sorted alphabetically by title
   */
  const unrankedItems = useMemo(() => {
    const unrankedTmdbIds = ranking.unrankedTmdbIds || [];
    const itemMap = new Map(items.map((item) => [item.tmdbId, item]));
    const unranked = unrankedTmdbIds
      .map((tmdbId) => {
        const item = itemMap.get(tmdbId);
        return item || null;
      })
      .filter((item): item is (typeof items)[0] => item !== null);

    // Sort alphabetically by title
    return unranked.sort((a, b) => a.title.localeCompare(b.title));
  }, [items, ranking.unrankedTmdbIds]);

  /**
   * Gets total items count for preview display
   */
  const totalItems = useMemo(() => {
    return ranking.tmdbIds.length + (ranking.unrankedTmdbIds?.length || 0);
  }, [ranking.tmdbIds.length, ranking.unrankedTmdbIds]);

  /**
   * Gets ranked and unranked counts
   */
  const stats = useMemo(() => {
    return {
      total: ranking.tmdbIds.length + (ranking.unrankedTmdbIds?.length || 0),
      ranked: ranking.tmdbIds.length,
      unranked: ranking.unrankedTmdbIds?.length || 0,
    };
  }, [ranking.tmdbIds.length, ranking.unrankedTmdbIds]);

  /**
   * Gets preview items (ranked items first, then unranked items if needed)
   * Shows up to 6 items with posters
   */
  const previewItems = useMemo(() => {
    const rankedWithPosters = rankedItems.filter(
      (item) => item.posterPath != null && item.posterPath.trim() !== ""
    );
    const unrankedWithPosters = unrankedItems.filter(
      (item) => item.posterPath != null && item.posterPath.trim() !== ""
    );

    // Take ranked items first (up to PREVIEW_ITEMS_COUNT)
    const preview: Array<{
      item: typeof items[0];
      posterUrl: string;
      rank?: number;
    }> = rankedWithPosters
      .slice(0, UI_CONSTANTS.PREVIEW_ITEMS_COUNT)
      .map((item, index) => {
        const posterUrl = TmdbService.getImageUrl(item.posterPath);
        return {
          item,
          posterUrl,
          rank: index + 1,
        };
      })
      .filter((previewItem) => previewItem.posterUrl && previewItem.posterUrl.trim() !== "");

    // If we have fewer than PREVIEW_ITEMS_COUNT ranked items, fill with unranked items
    if (preview.length < UI_CONSTANTS.PREVIEW_ITEMS_COUNT) {
      const remainingSlots = UI_CONSTANTS.PREVIEW_ITEMS_COUNT - preview.length;
      const unrankedToAdd = unrankedWithPosters
        .slice(0, remainingSlots)
        .map((item) => {
          const posterUrl = TmdbService.getImageUrl(item.posterPath);
          return {
            item,
            posterUrl,
          };
        })
        .filter((previewItem) => previewItem.posterUrl && previewItem.posterUrl.trim() !== "");
      preview.push(...unrankedToAdd);
    }

    return preview;
  }, [rankedItems, unrankedItems]);

  /**
   * Handles clicking on the ranking card
   */
  const handleClick = () => {
    navigate(`/rankings/${ranking.id}`);
  };

  /**
   * Handles edit action
   */
  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    onEdit(ranking);
  };

  /**
   * Handles delete action
   */
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    onDelete(ranking.id);
  };

  /**
   * Handles pin/unpin action
   */
  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    onTogglePin(ranking.id, !ranking.pinned);
  };

  return (
    <div className="ranking-card" onClick={handleClick}>
      <div className="ranking-card__header">
        <div className="ranking-card__title-group">
          {ranking.pinned && (
            <i className="fas fa-thumbtack ranking-card__pin-icon" />
          )}
          <h3 className="ranking-card__title" title={ranking.name}>
            {ranking.name}
          </h3>
        </div>
        <div className="ranking-card__menu" ref={menuRef}>
          <button
            type="button"
            className="ranking-card__menu-button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMenuOpen(!isMenuOpen);
            }}
            aria-label="Ranking options"
            title="Ranking options"
          >
            <i className="fas fa-ellipsis-v" />
          </button>
          {isMenuOpen && (
            <div className="ranking-card__menu-dropdown">
              <button
                type="button"
                className="ranking-card__menu-item"
                onClick={handleTogglePin}
              >
                <i
                  className={ranking.pinned ? "fas fa-thumbtack" : "far fa-thumbtack"}
                />
                <span>{ranking.pinned ? "Unpin" : "Pin"}</span>
              </button>
              <button
                type="button"
                className="ranking-card__menu-item"
                onClick={handleEdit}
              >
                <i className="fas fa-pen" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="ranking-card__menu-item ranking-card__menu-item--danger"
                onClick={handleDelete}
              >
                <i className="fas fa-trash" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="ranking-card__preview">
        {previewItems.length > 0 ? (
          <div className="ranking-card__preview-grid">
            {previewItems.map((previewItem) => (
              <div key={previewItem.item.id} className="ranking-card__preview-item">
                <img
                  src={previewItem.posterUrl}
                  alt={previewItem.item.title}
                  className="ranking-card__preview-image"
                />
                {previewItem.rank !== undefined && (
                  <div className="ranking-card__preview-rank">
                    {previewItem.rank}
                  </div>
                )}
              </div>
            ))}
            {totalItems > UI_CONSTANTS.PREVIEW_ITEMS_COUNT && (
              <div className="ranking-card__preview-more">+{totalItems - UI_CONSTANTS.PREVIEW_ITEMS_COUNT}</div>
            )}
          </div>
        ) : (
          <div className="ranking-card__preview-empty">No items yet</div>
        )}
      </div>

      <div className="ranking-card__stats">
        <div className="ranking-card__stats-details">
          <span className="ranking-card__stat-item">
            <i className="fas fa-list" />
            {stats.total}
          </span>
          {stats.ranked > 0 && (
            <span className="ranking-card__stat-item">
              <i className="fas fa-sort-numeric-down" />
              {stats.ranked} Ranked
            </span>
          )}
          {stats.unranked > 0 && (
            <span className="ranking-card__stat-item">
              <i className="fas fa-grip-lines" />
              {stats.unranked} Unranked
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Memoized RankingCard component to prevent unnecessary re-renders
 */
export const RankingCard = React.memo(RankingCardComponent);

