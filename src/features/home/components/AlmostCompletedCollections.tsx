import { useMemo } from "react";
import { ITEM_STATUS } from "../../../constants";
import type { Item } from "../../../state/item";
import { listItemMatchesItem, type List } from "../../../state/list";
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
 * in a horizontal row (Jellyfin-style).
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
        // Count each collection entry against the library by full identity
        // (tmdbId, plus seasonNumber for TV) so a collection containing season 1
        // of a show doesn't pull in every season of that show.
        let watched = 0;
        let unwatchedInLibrary = 0;
        let matchedEntries = 0;
        collection.items.forEach((entry) => {
          const matches = items.filter((item) =>
            listItemMatchesItem(entry, item)
          );
          if (matches.length === 0) {
            return;
          }
          matchedEntries += 1;
          const isWatched = matches.some(
            (item) => item.status === ITEM_STATUS.WATCHED
          );
          if (isWatched) {
            watched += 1;
          } else if (
            matches.some(
              (item) =>
                item.status === ITEM_STATUS.TO_WATCH ||
                item.status === ITEM_STATUS.WATCHING
            )
          ) {
            unwatchedInLibrary += 1;
          }
        });

        // Items in the collection that aren't in the library at all: counted per
        // collection entry, so one entry matching multiple library items (e.g.
        // several seasons stored separately) can't undercount.
        const notInLibrary = collection.items.length - matchedEntries;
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

  if (almostCompletedCollections.length === 0) {
    return null;
  }

  return (
    <HomeSection
      title="Almost Completed Collections"
      count={almostCompletedCollections.length}
      icon="fa-check-circle"
      showScrollArrows
    >
      <div className="almost-completed-collections__row">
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
    </HomeSection>
  );
}
