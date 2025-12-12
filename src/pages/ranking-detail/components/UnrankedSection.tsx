import { RankingItem } from "../../../features/rankings";
import type { Item } from "../../../state/item";

type DisplayItem = Pick<Item, "id" | "tmdbId" | "title" | "posterPath" | "mediaType" | "releaseDate" | "runtime" | "episodeRunTime" | "genres" | "status"> & Partial<Pick<Item, "voteAverage" | "seasonNumber">>;

type UnrankedSectionProps = {
  unrankedItems: DisplayItem[];
  isDragging: boolean;
  isDraggedFromUnranked: boolean;
  isShared?: boolean;
  libraryItemsMap?: Map<string, Item>;
  onDragStart?: (e: React.DragEvent, itemId: string, fromUnranked: boolean) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragEnd?: () => void;
  onItemClick?: (itemId: string) => void;
  onDelete?: (itemId: string) => void;
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv", seasonNumber?: number) => Promise<void>;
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
  isShared = false,
  libraryItemsMap,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onItemClick,
  onDelete,
  onAddToLibrary,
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
      onDragOver={isShared ? undefined : onDragOver}
      onDrop={isShared ? undefined : onDrop}
      onDragLeave={() => {}}
    >
      <h2 className="ranking-detail__section-title">
        <span>Unranked Items</span>
        {!isShared && unrankedItems.length > 0 && (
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
              className={`ranking-detail__unranked-item ${
                isShared ? "ranking-detail__unranked-item--shared" : ""
              }`}
              draggable={!isShared}
              onDragStart={isShared || !onDragStart ? undefined : (e) => onDragStart(e, item.id, true)}
              onDragEnd={isShared || !onDragEnd ? undefined : onDragEnd}
              onClick={isShared || !onItemClick ? undefined : () => onItemClick(item.id)}
            >
              <RankingItem
                item={item}
                onDelete={isShared || !onDelete ? undefined : () => onDelete(item.id)}
                isShared={isShared}
                onAddToLibrary={
                  onAddToLibrary && libraryItemsMap
                    ? (() => {
                        // Check if item exists in library using composite key for TV shows
                        const lookupKey =
                          item.mediaType === "tv" && item.seasonNumber !== undefined
                            ? `${item.tmdbId}-${item.seasonNumber}`
                            : `${item.tmdbId}`;
                        const itemInLibrary = libraryItemsMap.has(lookupKey);
                        return !itemInLibrary
                          ? (tmdbId: number, mediaType: "movie" | "tv") =>
                              onAddToLibrary(tmdbId, mediaType, item.seasonNumber)
                          : undefined;
                      })()
                    : undefined
                }
              />
            </div>
          ))}
        </div>
      ) : (
        <>
          {!isShared && (
            <div className="ranking-detail__unranked-section-empty">
              Drop items here to unrank them
            </div>
          )}
          <div className="ranking-detail__empty">
            <p>
              {isShared
                ? "No unranked items."
                : "No unranked items. Add items to the ranking to see them here, or drag ranked items here to unrank them."}
            </p>
          </div>
        </>
      )}
    </div>
  );
}

