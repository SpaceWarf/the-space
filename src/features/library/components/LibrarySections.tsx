import React, { useCallback } from "react";
import { ITEM_STATUS } from "../../../constants";
import type { Item, ItemStatus } from "../../../state/item";
import type { List } from "../../../state/list";
import { Poster } from "../../../components/poster";
import { CollapsibleSection } from "../../../components/collapsible-section";
import { EmptyState } from "../../../components/empty-state";
import "../styles/library-sections.scss";

/**
 * Library sections props
 */
type LibrarySectionsProps = {
  /** Items grouped by status */
  itemsByStatus: Record<ItemStatus, Item[]>;
  /** Handler for status change */
  onStatusChange?: (itemId: string, newStatus: ItemStatus) => void;
  /** Handler for item deletion */
  onDelete?: (itemId: string) => void;
  /** Lists for adding item to list modal */
  lists?: List[];
  /** Whether lists are loading */
  listsLoading?: boolean;
  /** Handler for adding item to a list */
  onAddToList?: (listId: string, tmdbId: number) => Promise<void>;
  /** Handler for adding item to library (for items not in library) */
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv") => Promise<void>;
  /** Map of tmdbId to library item to check if item exists in library (for shared collections) */
  libraryItemsMap?: Map<number, Item>;
  /** Status to expand (if provided, only this section will be expanded) */
  expandedStatus?: ItemStatus | null;
};

/**
 * Library sections component
 * Displays items grouped by status in collapsible sections
 */
const LibrarySectionsComponent = function LibrarySections({
  itemsByStatus,
  onStatusChange,
  onDelete,
  lists,
  listsLoading,
  onAddToList,
  onAddToLibrary,
  libraryItemsMap,
  expandedStatus,
}: LibrarySectionsProps) {
  /**
   * Memoized delete handler to prevent unnecessary re-renders
   */
  const handleDelete = useCallback(
    (itemId: string) => {
      if (onDelete) {
        onDelete(itemId);
      }
    },
    [onDelete]
  );

  /**
   * Memoized status change handler to prevent unnecessary re-renders
   */
  const handleStatusChange = useCallback(
    (itemId: string, newStatus: ItemStatus) => {
      onStatusChange?.(itemId, newStatus);
    },
    [onStatusChange]
  );

  return (
    <div className="library-sections">
      <CollapsibleSection
        title="To Watch"
        count={itemsByStatus.to_watch.length}
        defaultExpanded={expandedStatus ? expandedStatus === ITEM_STATUS.TO_WATCH : true}
        icon="fa-clock"
      >
        {itemsByStatus.to_watch.length > 0 ? (
          <div className="library-sections__grid">
            {itemsByStatus.to_watch.map((item) => {
              // For shared collections, only allow actions if item exists in user's library
              // Items in shared collections are never deletable
              const itemInLibrary = libraryItemsMap ? libraryItemsMap.has(item.tmdbId) : true;
              return (
                <Poster
                  key={item.id}
                  item={item}
                  onStatusChange={itemInLibrary ? handleStatusChange : undefined}
                  onDelete={libraryItemsMap ? undefined : handleDelete}
                  lists={lists}
                  listsLoading={listsLoading}
                  onAddToList={onAddToList}
                  onAddToLibrary={!itemInLibrary && onAddToLibrary ? onAddToLibrary : undefined}
                />
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon="fa-clock"
            title="No items to watch"
            description="Add movies or TV series to your library to get started"
          />
        )}
      </CollapsibleSection>

      <CollapsibleSection
        title="Watching"
        count={itemsByStatus.watching.length}
        defaultExpanded={expandedStatus ? expandedStatus === ITEM_STATUS.WATCHING : true}
        icon="fa-play-circle"
      >
        {itemsByStatus.watching.length > 0 ? (
          <div className="library-sections__grid">
            {itemsByStatus.watching.map((item) => {
              // For shared collections, only allow actions if item exists in user's library
              // Items in shared collections are never deletable
              const itemInLibrary = libraryItemsMap ? libraryItemsMap.has(item.tmdbId) : true;
              return (
                <Poster
                  key={item.id}
                  item={item}
                  onStatusChange={itemInLibrary ? handleStatusChange : undefined}
                  onDelete={libraryItemsMap ? undefined : handleDelete}
                  lists={lists}
                  listsLoading={listsLoading}
                  onAddToList={onAddToList}
                  onAddToLibrary={!itemInLibrary && onAddToLibrary ? onAddToLibrary : undefined}
                />
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon="fa-play-circle"
            title="No items currently watching"
            description="Start watching a TV series to see it here"
          />
        )}
      </CollapsibleSection>

      <CollapsibleSection
        title="Watched"
        count={itemsByStatus.watched.length}
        defaultExpanded={expandedStatus ? expandedStatus === ITEM_STATUS.WATCHED : true}
        icon="fa-check-circle"
      >
        {itemsByStatus.watched.length > 0 ? (
          <div className="library-sections__grid">
            {itemsByStatus.watched.map((item) => {
              // For shared collections, only allow actions if item exists in user's library
              // Items in shared collections are never deletable
              const itemInLibrary = libraryItemsMap ? libraryItemsMap.has(item.tmdbId) : true;
              return (
                <Poster
                  key={item.id}
                  item={item}
                  onStatusChange={itemInLibrary ? handleStatusChange : undefined}
                  onDelete={libraryItemsMap ? undefined : handleDelete}
                  lists={lists}
                  listsLoading={listsLoading}
                  onAddToList={onAddToList}
                  onAddToLibrary={!itemInLibrary && onAddToLibrary ? onAddToLibrary : undefined}
                />
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon="fa-check-circle"
            title="No watched items"
            description="Mark items as watched to see them here"
          />
        )}
      </CollapsibleSection>
    </div>
  );
};

/**
 * Memoized LibrarySections component to prevent unnecessary re-renders
 */
export const LibrarySections = React.memo(LibrarySectionsComponent);
