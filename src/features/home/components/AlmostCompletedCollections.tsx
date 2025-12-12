import { useMemo } from "react";
import { ITEM_STATUS } from "../../../constants";
import { EmptyState } from "../../../components/empty-state";
import type { Item } from "../../../state/item";
import type { List } from "../../../state/list";
import type { User } from "../../../state/user";
import { ListCard } from "../../lists/components/ListCard";
import { HomeSection } from "./HomeSection";
import "../styles/almost-completed-collections.scss";

/**
 * List with share information
 */
type ListWithShareInfo = List & {
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * Almost completed collections props
 */
type AlmostCompletedCollectionsProps = {
  /** All collections */
  collections: ListWithShareInfo[];
  /** All library items */
  items: Item[];
  /** Handler for editing a collection */
  onEditCollection?: (list: List) => void;
  /** Handler for deleting a collection */
  onDeleteCollection?: (listId: string) => void;
  /** Handler for toggling pin status of a collection */
  onTogglePinCollection?: (listId: string, pinned: boolean) => void;
  /** Handler for sharing a collection */
  onShareCollection?: (list: List) => void;
  /** Handler for removing a shared collection */
  onRemoveSharedCollection?: (listId: string) => void;
};

/**
 * Almost completed collections component
 * Displays collections that are almost completed (2 or less unwatched items or >90% complete)
 */
export function AlmostCompletedCollections({
  collections,
  items,
  onEditCollection,
  onDeleteCollection,
  onTogglePinCollection,
  onShareCollection,
  onRemoveSharedCollection,
}: AlmostCompletedCollectionsProps) {
  /**
   * Calculates almost completed collections
   * A collection is almost completed if:
   * - 2 or less items are unwatched, OR
   * - completion percentage is above 90%
   */
  const almostCompletedCollections = useMemo(() => {
    return collections
      .map((collection) => {
        // Get items from library that match the collection's items
        const collectionTmdbIds = new Set(collection.items.map((item) => item.tmdbId));
        const collectionItems = items.filter((item) =>
          collectionTmdbIds.has(item.tmdbId)
        );

        // Count watched items
        const watched = collectionItems.filter(
          (item) => item.status === ITEM_STATUS.WATCHED
        ).length;

        // Count unwatched items:
        // - Items in library with status "to_watch" or "watching"
        // - Items not in library at all
        const unwatchedInLibrary = collectionItems.filter(
          (item) => item.status === ITEM_STATUS.TO_WATCH || item.status === ITEM_STATUS.WATCHING
        ).length;
        const notInLibrary = collection.items.length - collectionItems.length;
        const unwatched = unwatchedInLibrary + notInLibrary;

        // Calculate completion percentage
        const totalItems = collection.items.length;
        const completionPercentage =
          totalItems > 0 ? Math.round((watched / totalItems) * 100) : 0;

        return {
          collection,
          watched,
          unwatched,
          totalItems,
          completionPercentage,
        };
      })
      .filter(
        ({ unwatched, completionPercentage, totalItems }) =>
          totalItems > 0 &&
          completionPercentage < 100 &&
          unwatched > 0 &&
          (unwatched <= 2 || completionPercentage > 90)
      )
      .sort((a, b) => {
        // Sort by completion percentage (highest first), then by unwatched count (lowest first)
        if (b.completionPercentage !== a.completionPercentage) {
          return b.completionPercentage - a.completionPercentage;
        }
        return a.unwatched - b.unwatched;
      });
  }, [collections, items]);

  return (
    <HomeSection
      title="Almost Completed Collections"
      count={almostCompletedCollections.length}
      icon="fa-check-circle"
    >
      {almostCompletedCollections.length > 0 ? (
        <div className="almost-completed-collections">
          <div className="almost-completed-collections__masonry">
            {almostCompletedCollections.map(({ collection }) => (
              <div key={collection.id} className="almost-completed-collections__item">
                <ListCard
                  list={collection}
                  onEdit={onEditCollection}
                  onDelete={onDeleteCollection}
                  onTogglePin={onTogglePinCollection}
                  onShare={onShareCollection}
                  onRemoveShared={onRemoveSharedCollection}
                  isShared={collection.isShared}
                  sharedBy={collection.sharedBy}
                  shareCount={collection.shareCount}
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <EmptyState
          icon="fa-check-circle"
          title="No collections are almost completed yet"
          description="Collections with 2 or fewer unwatched items or over 90% completion will appear here"
        />
      )}
    </HomeSection>
  );
}

