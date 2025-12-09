import { RankingItem } from "../../../features/rankings";
import type { Item } from "../../../state/item";

type RankingItemType = {
  id: string;
  tmdbId: number;
  title: string;
};

type RankedSectionProps = {
  rankingItems: RankingItemType[];
  items: Item[];
  draggedItemId: string | null;
  dragOverIndex: number | null;
  isDraggedFromUnranked: boolean;
  isDragging: boolean;
  onDragStart: (e: React.DragEvent, itemId: string, fromUnranked: boolean) => void;
  onDragOver: (index: number) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent, index: number) => void;
  onDragEnd: () => void;
  onRankedSectionDragOver: (e: React.DragEvent) => void;
  onRankedSectionDrop: (e: React.DragEvent) => void;
  onRankedSectionDragLeave: () => void;
  onDelete: (itemId: string) => void;
};

/**
 * RankedSection component
 * Displays ranked items with drag and drop reordering
 */
export function RankedSection({
  rankingItems,
  items,
  draggedItemId,
  dragOverIndex,
  isDraggedFromUnranked,
  isDragging,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onRankedSectionDragOver,
  onRankedSectionDrop,
  onRankedSectionDragLeave,
  onDelete,
}: RankedSectionProps) {
  return (
    <div
      className={`ranking-detail__ranked-section ${
        isDraggedFromUnranked && isDragging
          ? "ranking-detail__ranked-section--drag-over"
          : ""
      }`}
      onDragOver={onRankedSectionDragOver}
      onDrop={onRankedSectionDrop}
      onDragLeave={onRankedSectionDragLeave}
    >
      <h2 className="ranking-detail__section-title">
        <span>Ranked Items</span>
        <span className="ranking-detail__section-hint">
          (Drag to reorder)
        </span>
      </h2>
      {rankingItems.length > 0 ? (
        <div className="ranking-detail__items">
          {rankingItems.map((item, index) => {
            const libraryItem = items.find((i) => i.id === item.id);
            if (!libraryItem) {
              return null;
            }
            const isDragged = draggedItemId === item.id;
            const isDragOver = dragOverIndex === index;

            return (
              <div
                key={item.id}
                className={`ranking-detail__item ${
                  isDragged ? "ranking-detail__item--dragging" : ""
                } ${isDragOver ? "ranking-detail__item--drag-over" : ""}`}
                draggable
                onDragStart={(e) => onDragStart(e, item.id, false)}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = "move";
                  onDragOver(index);
                }}
                onDragLeave={(e) => {
                  e.stopPropagation();
                  onDragLeave();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onDrop(e, index);
                }}
                onDragEnd={onDragEnd}
              >
                <RankingItem
                  item={libraryItem}
                  onDelete={() => onDelete(item.id)}
                  rank={index + 1}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="ranking-detail__empty">
          <p>No items in this ranking yet. Add items to get started!</p>
        </div>
      )}
    </div>
  );
}

