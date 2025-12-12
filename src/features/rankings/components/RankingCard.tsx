import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { UI_CONSTANTS } from "../../../constants/ui";
import { DataContext } from "../../../contexts/DataContext";
import { useLibraryItems } from "../../library";
import { TmdbService } from "../../../services/tmdb";
import type { Item } from "../../../state/item";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";
import "../styles/ranking-card.scss";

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
  onShare,
  onRemoveShared,
  isShared = false,
  sharedBy = null,
  shareCount = 0,
}: RankingCardProps) {
  const navigate = useNavigate();
  const { items } = useLibraryItems();
  const { userData } = useContext(DataContext);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  /**
   * Determines if this ranking is owned by the current user
   */
  const isOwned = useMemo(() => {
    return !isShared && ranking.userId === userData?.id;
  }, [isShared, ranking.userId, userData?.id]);

  /**
   * Gets user initials for display
   */
  const getUserInitials = (user: User): string => {
    if (!user.name) {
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
   * Gets ranked items (items in the ranking that are ranked)
   * Uses metadata from ranking, enriched with library items if available
   */
  const rankedItems = useMemo(() => {
    // Create a map with composite keys for TV shows
    const itemMap = new Map<string, Item>();
    items.forEach((item) => {
      const key =
        item.mediaType === "tv" && item.seasonNumber !== undefined
          ? `${item.tmdbId}-${item.seasonNumber}`
          : `${item.tmdbId}`;
      itemMap.set(key, item);
    });

    return ranking.items.map((metadata) => {
      // Create lookup key matching the map key format
      const lookupKey =
        metadata.mediaType === "tv" && metadata.seasonNumber !== undefined
          ? `${metadata.tmdbId}-${metadata.seasonNumber}`
          : `${metadata.tmdbId}`;
      
      const libraryItem = itemMap.get(lookupKey);
      // Use library item if available, otherwise use metadata converted to display format
      return libraryItem || {
        id: `ranking-item-${metadata.tmdbId}${metadata.seasonNumber !== undefined ? `-s${metadata.seasonNumber}` : ""}`,
        tmdbId: metadata.tmdbId,
        title: metadata.title,
        posterPath: metadata.posterPath,
        mediaType: metadata.mediaType,
        releaseDate: metadata.releaseDate,
        runtime: metadata.runtime,
        episodeRunTime: metadata.episodeRunTime,
        genres: metadata.genres,
        voteAverage: metadata.voteAverage ?? null,
        status: "to_watch" as const,
        seasonNumber: metadata.seasonNumber,
      };
    });
  }, [items, ranking.items]);

  /**
   * Gets unranked items (items in the ranking but not yet ranked)
   * Uses metadata from ranking, enriched with library items if available
   * Sorted alphabetically by title
   */
  const unrankedItems = useMemo(() => {
    const unrankedMetadata = ranking.unrankedItems || [];
    
    // Create a map with composite keys for TV shows
    const itemMap = new Map<string, Item>();
    items.forEach((item) => {
      const key =
        item.mediaType === "tv" && item.seasonNumber !== undefined
          ? `${item.tmdbId}-${item.seasonNumber}`
          : `${item.tmdbId}`;
      itemMap.set(key, item);
    });

    const unranked = unrankedMetadata.map((metadata) => {
      // Create lookup key matching the map key format
      const lookupKey =
        metadata.mediaType === "tv" && metadata.seasonNumber !== undefined
          ? `${metadata.tmdbId}-${metadata.seasonNumber}`
          : `${metadata.tmdbId}`;
      
      const libraryItem = itemMap.get(lookupKey);
      // Use library item if available, otherwise use metadata converted to display format
      return libraryItem || {
        id: `ranking-item-${metadata.tmdbId}${metadata.seasonNumber !== undefined ? `-s${metadata.seasonNumber}` : ""}`,
        tmdbId: metadata.tmdbId,
        title: metadata.title,
        posterPath: metadata.posterPath,
        mediaType: metadata.mediaType,
        releaseDate: metadata.releaseDate,
        runtime: metadata.runtime,
        episodeRunTime: metadata.episodeRunTime,
        genres: metadata.genres,
        voteAverage: metadata.voteAverage ?? null,
        status: "to_watch" as const,
        seasonNumber: metadata.seasonNumber,
      };
    });

    // Sort alphabetically by title
    return unranked.sort((a, b) => a.title.localeCompare(b.title));
  }, [items, ranking.unrankedItems]);

  /**
   * Gets total items count for preview display
   */
  const totalItems = useMemo(() => {
    return ranking.items.length + (ranking.unrankedItems?.length || 0);
  }, [ranking.items.length, ranking.unrankedItems]);

  /**
   * Gets ranked and unranked counts
   */
  const stats = useMemo(() => {
    return {
      total: ranking.items.length + (ranking.unrankedItems?.length || 0),
      ranked: ranking.items.length,
      unranked: ranking.unrankedItems?.length || 0,
    };
  }, [ranking.items.length, ranking.unrankedItems]);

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
      item: Item;
      posterUrl: string;
      rank?: number;
    }> = rankedWithPosters
      .slice(0, UI_CONSTANTS.PREVIEW_ITEMS_COUNT)
      .map((item, index) => {
        const posterUrl = TmdbService.getImageUrl(item.posterPath);
        return {
          item: item as Item,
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
            item: item as Item,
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
    if (onEdit) {
      onEdit(ranking);
    }
  };

  /**
   * Handles delete action
   */
  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    if (onDelete) {
      onDelete(ranking.id);
    }
  };

  /**
   * Handles pin/unpin action
   */
  const handleTogglePin = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    if (onTogglePin) {
      onTogglePin(ranking.id, !ranking.pinned);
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
      onShare(ranking);
    }
  };

  /**
   * Handles remove shared ranking action
   */
  const handleRemoveShared = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    if (onRemoveShared) {
      onRemoveShared(ranking.id);
    }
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
          {isShared && sharedBy && (
            <div className="ranking-card__shared-badge" title={`Shared by ${sharedBy.name}`}>
              {getUserInitials(sharedBy)}
            </div>
          )}
        </div>
        <div className="ranking-card__actions">
          {isOwned && onShare && shareCount > 0 && (
            <button
              type="button"
              className="ranking-card__share-button"
              onClick={(e) => {
                e.stopPropagation();
                handleShare(e);
              }}
              aria-label={`Share ranking (shared with ${shareCount} user${shareCount !== 1 ? "s" : ""})`}
              title={`Share ranking (shared with ${shareCount} user${shareCount !== 1 ? "s" : ""})`}
            >
              <i className="fas fa-share" />
              <span className="ranking-card__share-count" aria-label={`Shared with ${shareCount} user${shareCount !== 1 ? "s" : ""}`}>
                {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                  ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                  : shareCount}
              </span>
            </button>
          )}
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
              {isOwned && (
                <>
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
                  {onShare && (
                    <button
                      type="button"
                      className="ranking-card__menu-item"
                      onClick={handleShare}
                    >
                      <i className="fas fa-share" />
                      <span>Share</span>
                      {shareCount > 0 && (
                        <span className="ranking-card__share-badge" aria-label={`Shared with ${shareCount} user${shareCount !== 1 ? "s" : ""}`}>
                          {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                            ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                            : shareCount}
                        </span>
                      )}
                    </button>
                  )}
                  {onEdit && (
                    <button
                      type="button"
                      className="ranking-card__menu-item"
                      onClick={handleEdit}
                    >
                      <i className="fas fa-pen" />
                      <span>Edit</span>
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      className="ranking-card__menu-item ranking-card__menu-item--danger"
                      onClick={handleDelete}
                    >
                      <i className="fas fa-trash" />
                      <span>Delete</span>
                    </button>
                  )}
                </>
              )}
              {isShared && onRemoveShared && (
                <button
                  type="button"
                  className="ranking-card__menu-item ranking-card__menu-item--danger"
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

