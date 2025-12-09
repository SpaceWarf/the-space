import { RankingItem } from "../../../features/rankings";
import type { Item } from "../../../state/item";

type UnrankedSectionProps = {
  unrankedItems: Item[];
  isDragging: boolean;
  isDraggedFromUnranked: boolean;
  onDragStart: (e: React.DragEvent, itemId: string, fromUnranked: boolean) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onItemClick: (itemId: string) => void;
  onDelete: (itemId: string) => void;
  unrankedDropZoneRef: React.RefObject<HTMLDivElement | null>;
};

/**
 * UnrankedSection component
 * Displays unranked items that can be added to the ranking
 */
export function UnrankedSection({
  unrankedItems,
  isDragging,
  isDraggedFromUnranked,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onItemClick,
  onDelete,
  unrankedDropZoneRef,
}: UnrankedSectionProps) {
  return (
    <div
      className={`ranking-detail__unranked-section ${
        isDragging && !isDraggedFromUnranked
          ? "ranking-detail__unranked-section--drag-over"
          : ""
      }`}
      ref={unrankedDropZoneRef}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragLeave={() => {}}
    >
      <h2 className="ranking-detail__section-title">
        <span>Unranked Items</span>
        {unrankedItems.length > 0 && (
          <span className="ranking-detail__section-hint">
            (Click or drag to add)
          </span>
        )}
      </h2>
      {unrankedItems.length > 0 ? (
        <div className="ranking-detail__unranked-grid">
          {unrankedItems.map((item) => (
            <div
              key={item.id}
              className="ranking-detail__unranked-item"
              draggable
              onDragStart={(e) => onDragStart(e, item.id, true)}
              onDragEnd={onDragEnd}
              onClick={() => onItemClick(item.id)}
            >
              <RankingItem
                item={item}
                onDelete={() => onDelete(item.id)}
              />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="ranking-detail__unranked-section-empty">
            Drop items here to unrank them
          </div>
          <div className="ranking-detail__empty">
            <p>
              No unranked items. Add items to the ranking to see them
              here, or drag ranked items here to unrank them.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

