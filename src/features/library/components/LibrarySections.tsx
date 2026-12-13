import React, { useCallback } from "react";
import { ITEM_STATUS } from "../../../constants";
import type { Item, ItemStatus } from "../../../state/item";
import type { List } from "../../../state/list";
import type { Ranking } from "../../../state/ranking";
import { Poster } from "../../../components/poster";
import { CollapsibleSection } from "../../../components/collapsible-section";
import { EmptyState } from "../../../components/empty-state";
import { groupItemsBy } from "../hooks/useLibraryGroups";
import type { GroupByMode } from "../../../components/view-controls";
import "../styles/library-sections.scss";

/**
 * Library sections props
 */
type LibrarySectionsProps = {
  /** Items grouped by status */
  itemsByStatus: Record<ItemStatus, Item[]>;
  /**
   * The flat, filtered-and-sorted item list, in display order. Used for the
   * ungrouped ("none") view so items keep the active sort order instead of
   * being re-ordered by status.
   */
  sortedItems?: Item[];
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
  /** Handler for removing an item from a list (enables de-selecting current lists) */
  onRemoveFromList?: (listId: string, itemId: string) => Promise<void>;
  /** Rankings for adding item to ranking modal */
  rankings?: Ranking[];
  /** Whether rankings are loading */
  rankingsLoading?: boolean;
  /** Handler for adding item to a ranking */
  onAddToRanking?: (rankingId: string, itemId: string) => Promise<void>;
  /** Handler for removing an item from a ranking (enables de-selecting current rankings) */
  onRemoveFromRanking?: (rankingId: string, itemId: string) => Promise<void>;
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
  /** How to group items (default: "status") */
  groupBy?: GroupByMode;
};

/**
 * Library sections component
 * Displays items grouped by the active group-by mode (status, genre, decade,
 * or media type — one collapsible section per group) or as a single flat grid
 * ("none" mode).
 */
const LibrarySectionsComponent = function LibrarySections({
  itemsByStatus,
  sortedItems,
  onStatusChange,
  onDelete,
  lists,
  listsLoading,
  onAddToList,
  onRemoveFromList,
  rankings,
  rankingsLoading,
  onAddToRanking,
  onRemoveFromRanking,
  onAddToLibrary,
  libraryItemsMap,
  isOwned = false,
  isShared = false,
  expandedStatus,
  showWatchingSection = true,
  groupBy = "status",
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

  /**
   * Renders a single item poster with the correct in-library/delete affordances.
   */
  const renderPoster = (item: Item) => {
    const lookupKey =
      item.mediaType === "tv" && item.seasonNumber !== undefined
        ? `${item.tmdbId}-${item.seasonNumber}`
        : `${item.tmdbId}`;
    const itemInLibrary = libraryItemsMap ? libraryItemsMap.has(lookupKey) : true;
    // Allow deletion if:
    // - In library page (no libraryItemsMap): allow if onDelete is provided
    // - In collection: owned AND (not in library OR (in library AND not shared))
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
        onRemoveFromList={onRemoveFromList}
        rankings={rankings}
        rankingsLoading={rankingsLoading}
        onAddToRanking={onAddToRanking}
        onRemoveFromRanking={onRemoveFromRanking}
        onAddToLibrary={
          !itemInLibrary && onAddToLibrary
            ? (tmdbId: number, mediaType: "movie" | "tv") =>
                onAddToLibrary(tmdbId, mediaType, item.seasonNumber)
            : undefined
        }
      />
    );
  };

  /**
   * Renders a grid of items or an empty state.
   */
  const renderGrid = (
    items: Item[],
    emptyIcon: string,
    emptyTitle: string,
    emptyDescription: string
  ) =>
    items.length > 0 ? (
      <div className="library-sections__grid">{items.map(renderPoster)}</div>
    ) : (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
      />
    );

  /**
   * The flat, display-ordered item list: the sortedItems prop when provided,
   * otherwise the status buckets concatenated in their fixed order. The
   * ungrouped and genre/decade/media-type views both derive from it.
   */
  const flatItems =
    sortedItems ??
    [
      ...itemsByStatus.to_watch,
      ...(showWatchingSection ? itemsByStatus.watching : []),
      ...itemsByStatus.watched,
    ];

  // Flat, ungrouped view: a single grid of all items in the active sort order.
  if (groupBy === "none") {
    return (
      <div className="library-sections">
        {renderGrid(
          flatItems,
          "fa-film",
          "No items",
          "Adjust your filters or add items to your library"
        )}
      </div>
    );
  }

  // Genre/decade/media-type views: one collapsible section per group, in the
  // groups' own order (alphabetical or numeric; see groupItemsBy).
  if (groupBy !== "status") {
    const groups = groupItemsBy(flatItems, groupBy);
    if (groups.length === 0) {
      return (
        <div className="library-sections">
          <EmptyState
            icon="fa-film"
            title="No items"
            description="Adjust your filters or add items to your library"
          />
        </div>
      );
    }
    return (
      <div className="library-sections">
        {groups.map((group) => (
          <CollapsibleSection
            key={group.key}
            title={group.label}
            count={group.items.length}
            defaultExpanded
          >
            {renderGrid(
              group.items,
              "fa-film",
              "No items",
              "Adjust your filters or add items to your library"
            )}
          </CollapsibleSection>
        ))}
      </div>
    );
  }

  return (
    <div className="library-sections">
      <CollapsibleSection
        title="To Watch"
        count={itemsByStatus.to_watch.length}
        defaultExpanded={expandedStatus ? expandedStatus === ITEM_STATUS.TO_WATCH : true}
        icon="fa-clock"
      >
        {renderGrid(
          itemsByStatus.to_watch,
          "fa-clock",
          "No items to watch",
          "Add movies or TV series to your library to get started"
        )}
      </CollapsibleSection>

      {showWatchingSection && (
        <CollapsibleSection
          title="Watching"
          count={itemsByStatus.watching.length}
          defaultExpanded={expandedStatus ? expandedStatus === ITEM_STATUS.WATCHING : true}
          icon="fa-play-circle"
        >
          {renderGrid(
            itemsByStatus.watching,
            "fa-play-circle",
            "No items currently watching",
            "Start watching a TV series to see it here"
          )}
        </CollapsibleSection>
      )}

      <CollapsibleSection
        title="Watched"
        count={itemsByStatus.watched.length}
        defaultExpanded={expandedStatus ? expandedStatus === ITEM_STATUS.WATCHED : !!libraryItemsMap}
        icon="fa-check-circle"
      >
        {renderGrid(
          itemsByStatus.watched,
          "fa-check-circle",
          "No watched items",
          "Mark items as watched to see them here"
        )}
      </CollapsibleSection>
    </div>
  );
};

/**
 * Memoized LibrarySections component to prevent unnecessary re-renders
 */
export const LibrarySections = React.memo(LibrarySectionsComponent);
