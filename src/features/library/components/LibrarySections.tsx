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
  onAddToList?: (listId: string, itemId: string) => Promise<void>;
  /** Handler for adding item to library (for items not in library) */
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv", seasonNumber?: number) => Promise<void>;
  /** Map of (tmdbId or tmdbId-seasonNumber) to library item to check if item exists in library */
  libraryItemsMap?: Map<string, Item>;
  /** Whether the collection is owned by the current user (editable) */
  isOwned?: boolean;
  /** Whether the collection is shared (user is recipient) */
  isShared?: boolean;
  /** Status to expand (if provided, only this section will be expanded) */
  expandedStatus?: ItemStatus | null;
  /** Whether to show the Watching section (only show if collection has TV shows) */
  showWatchingSection?: boolean;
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
  isOwned = false,
  isShared = false,
  expandedStatus,
  showWatchingSection = true,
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
              // Check if item exists in library using composite key for TV shows
              const lookupKey =
                item.mediaType === "tv" && item.seasonNumber !== undefined
                  ? `${item.tmdbId}-${item.seasonNumber}`
                  : `${item.tmdbId}`;
              const itemInLibrary = libraryItemsMap ? libraryItemsMap.has(lookupKey) : true;
              // Allow deletion if:
              // - In library page (no libraryItemsMap): allow if onDelete is provided
              // - In collection: collection is owned AND (item is not in library OR (item is in library AND collection is not shared))
              const canDelete = libraryItemsMap
                ? isOwned && onDelete && (!itemInLibrary || (itemInLibrary && !isShared))
                : onDelete !== undefined;
              return (
                <Poster
                  key={item.id}
                  item={item}
                  onStatusChange={itemInLibrary ? handleStatusChange : undefined}
                  onDelete={canDelete ? handleDelete : undefined}
                  lists={lists}
                  listsLoading={listsLoading}
                  onAddToList={onAddToList}
                  onAddToLibrary={
                    !itemInLibrary && onAddToLibrary
                      ? (tmdbId: number, mediaType: "movie" | "tv") =>
                          onAddToLibrary(tmdbId, mediaType, item.seasonNumber)
                      : undefined
                  }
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

      {showWatchingSection && (
        <CollapsibleSection
          title="Watching"
          count={itemsByStatus.watching.length}
          defaultExpanded={expandedStatus ? expandedStatus === ITEM_STATUS.WATCHING : true}
          icon="fa-play-circle"
        >
        {itemsByStatus.watching.length > 0 ? (
          <div className="library-sections__grid">
            {itemsByStatus.watching.map((item) => {
              // Check if item exists in library using composite key for TV shows
              const lookupKey =
                item.mediaType === "tv" && item.seasonNumber !== undefined
                  ? `${item.tmdbId}-${item.seasonNumber}`
                  : `${item.tmdbId}`;
              const itemInLibrary = libraryItemsMap ? libraryItemsMap.has(lookupKey) : true;
              // Allow deletion if:
              // - In library page (no libraryItemsMap): allow if onDelete is provided
              // - In collection: collection is owned AND (item is not in library OR (item is in library AND collection is not shared))
              const canDelete = libraryItemsMap
                ? isOwned && onDelete && (!itemInLibrary || (itemInLibrary && !isShared))
                : onDelete !== undefined;
              return (
                <Poster
                  key={item.id}
                  item={item}
                  onStatusChange={itemInLibrary ? handleStatusChange : undefined}
                  onDelete={canDelete ? handleDelete : undefined}
                  lists={lists}
                  listsLoading={listsLoading}
                  onAddToList={onAddToList}
                  onAddToLibrary={
                    !itemInLibrary && onAddToLibrary
                      ? (tmdbId: number, mediaType: "movie" | "tv") =>
                          onAddToLibrary(tmdbId, mediaType, item.seasonNumber)
                      : undefined
                  }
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
      )}

      <CollapsibleSection
        title="Watched"
        count={itemsByStatus.watched.length}
        defaultExpanded={expandedStatus ? expandedStatus === ITEM_STATUS.WATCHED : !!libraryItemsMap}
        icon="fa-check-circle"
      >
        {itemsByStatus.watched.length > 0 ? (
          <div className="library-sections__grid">
            {itemsByStatus.watched.map((item) => {
              // Check if item exists in library using composite key for TV shows
              const lookupKey =
                item.mediaType === "tv" && item.seasonNumber !== undefined
                  ? `${item.tmdbId}-${item.seasonNumber}`
                  : `${item.tmdbId}`;
              const itemInLibrary = libraryItemsMap ? libraryItemsMap.has(lookupKey) : true;
              // Allow deletion if:
              // - In library page (no libraryItemsMap): allow if onDelete is provided
              // - In collection: collection is owned AND (item is not in library OR (item is in library AND collection is not shared))
              const canDelete = libraryItemsMap
                ? isOwned && onDelete && (!itemInLibrary || (itemInLibrary && !isShared))
                : onDelete !== undefined;
              return (
                <Poster
                  key={item.id}
                  item={item}
                  onStatusChange={itemInLibrary ? handleStatusChange : undefined}
                  onDelete={canDelete ? handleDelete : undefined}
                  lists={lists}
                  listsLoading={listsLoading}
                  onAddToList={onAddToList}
                  onAddToLibrary={
                    !itemInLibrary && onAddToLibrary
                      ? (tmdbId: number, mediaType: "movie" | "tv") =>
                          onAddToLibrary(tmdbId, mediaType, item.seasonNumber)
                      : undefined
                  }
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
