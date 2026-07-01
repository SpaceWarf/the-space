import { RankingItem } from "../../../features/rankings";
import type { Item } from "../../../state/item";
import type { Ranking } from "../../../state/ranking";
import { listItemMetadataToDisplayItem } from "../../../state/list";
import type { DisplayItem } from "../../../state/mediaDisplay";

type RankingItemType = {
  id: string;
  tmdbId: number;
  title: string;
};

type RankedSectionProps = {
  rankingItems: RankingItemType[];
  items: Item[];
  ranking: Ranking | null;
  draggedItemId: string | null;
  dragOverIndex: number | null;
  isDraggedFromUnranked: boolean;
  isDragging: boolean;
  isShared?: boolean;
  libraryItemsMap?: Map<string, Item>;
  onDragStart?: (e: React.DragEvent, itemId: string, fromUnranked: boolean) => void;
  onDragOver?: (index: number) => void;
  onDragLeave?: () => void;
  onDrop?: (e: React.DragEvent, index: number) => void;
  onDragEnd?: () => void;
  onRankedSectionDragOver?: (e: React.DragEvent) => void;
  onRankedSectionDrop?: (e: React.DragEvent) => void;
  onRankedSectionDragLeave?: () => void;
  onDelete?: (itemId: string) => void;
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv", seasonNumber?: number) => Promise<void>;
  /** Accessible reorder handler (move item up/down one position) */
  onMoveItem?: (itemId: string, direction: "up" | "down") => void;
};

/**
 * RankedSection component
 * Displays ranked items with drag and drop reordering
 */
export function RankedSection({
  rankingItems,
  items,
  ranking,
  draggedItemId,
  dragOverIndex,
  isDraggedFromUnranked,
  isDragging,
  isShared = false,
  libraryItemsMap,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onRankedSectionDragOver,
  onRankedSectionDrop,
  onRankedSectionDragLeave,
  onDelete,
  onAddToLibrary,
  onMoveItem,
}: RankedSectionProps) {
  return (
    <div
      className={`ranking-detail__ranked-section ${
        isDraggedFromUnranked && isDragging
          ? "ranking-detail__ranked-section--drag-over"
          : ""
      }`}
      onDragOver={isShared ? undefined : onRankedSectionDragOver}
      onDrop={isShared ? undefined : onRankedSectionDrop}
      onDragLeave={isShared ? undefined : onRankedSectionDragLeave}
    >
      <h2 className="ranking-detail__section-title">
        <span>Ranked Items</span>
        {!isShared && (
          <span className="ranking-detail__section-hint">
            (Drag or use the arrows to reorder)
          </span>
        )}
      </h2>
      {rankingItems.length > 0 ? (
        <div className="ranking-detail__items">
          {rankingItems.map((item, index) => {
            // Try to find item in library first
            let displayItem: DisplayItem | null = items.find((i) => i.id === item.id) || null;
            
            // If not found in library, use metadata from ranking (for shared rankings)
            if (!displayItem && ranking && ranking.items[index]) {
              const metadata = ranking.items[index];
              displayItem = listItemMetadataToDisplayItem(metadata) as DisplayItem;
            }
            
            // If still no item, skip rendering
            if (!displayItem) {
              return null;
            }
            
            const isDragged = draggedItemId === item.id;
            const isDragOver = dragOverIndex === index;

            return (
              <div
                key={item.id}
                className={`ranking-detail__item ${
                  isDragged ? "ranking-detail__item--dragging" : ""
                } ${isDragOver ? "ranking-detail__item--drag-over" : ""} ${
                  isShared ? "ranking-detail__item--shared" : ""
                }`}
                draggable={!isShared}
                onDragStart={isShared || !onDragStart ? undefined : (e) => onDragStart(e, item.id, false)}
                onDragOver={isShared || !onDragOver ? undefined : (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "move";
                  onDragOver(index);
                }}
                onDragLeave={isShared || !onDragLeave ? undefined : (e) => {
                  e.stopPropagation();
                  onDragLeave();
                }}
                onDrop={isShared || !onDrop ? undefined : (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onDrop(e, index);
                }}
                onDragEnd={isShared || !onDragEnd ? undefined : onDragEnd}
              >
                <RankingItem
                  item={displayItem}
                  onDelete={isShared || !onDelete ? undefined : () => onDelete(item.id)}
                  rank={index + 1}
                  isShared={isShared}
                  onMoveUp={
                    !isShared && onMoveItem && index > 0
                      ? () => onMoveItem(item.id, "up")
                      : undefined
                  }
                  onMoveDown={
                    !isShared && onMoveItem && index < rankingItems.length - 1
                      ? () => onMoveItem(item.id, "down")
                      : undefined
                  }
                  onAddToLibrary={
                    onAddToLibrary && libraryItemsMap
                      ? (() => {
                          // Check if item exists in library using composite key for TV shows
                          const lookupKey =
                            displayItem.mediaType === "tv" && displayItem.seasonNumber !== undefined
                              ? `${displayItem.tmdbId}-${displayItem.seasonNumber}`
                              : `${displayItem.tmdbId}`;
                          const itemInLibrary = libraryItemsMap.has(lookupKey);
                          return !itemInLibrary
                            ? (tmdbId: number, mediaType: "movie" | "tv") =>
                                onAddToLibrary(tmdbId, mediaType, displayItem.seasonNumber)
                            : undefined;
                        })()
                      : undefined
                  }
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="ranking-detail__empty">
          <p>
            {isShared
              ? "No items in this ranking."
              : "No items in this ranking yet. Add items to get started!"}
          </p>
        </div>
      )}
    </div>
  );
}

