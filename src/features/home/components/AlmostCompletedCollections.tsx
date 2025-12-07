import { useMemo } from "react";
import { useNavigate } from "react-router";
import { CollapsibleSection } from "../../../components/collapsible-section";
import type { Item } from "../../../state/item";
import type { List } from "../../../state/list";
import "../styles/almost-completed-collections.scss";

/**
 * Almost completed collections props
 */
type AlmostCompletedCollectionsProps = {
  /** All collections */
  collections: List[];
  /** All library items */
  items: Item[];
};

/**
 * Almost completed collections component
 * Displays collections that are almost completed (2 or less unwatched items or >90% complete)
 */
export function AlmostCompletedCollections({
  collections,
  items,
}: AlmostCompletedCollectionsProps) {
  const navigate = useNavigate();

  /**
   * Calculates almost completed collections
   * A collection is almost completed if:
   * - 2 or less items are unwatched, OR
   * - completion percentage is above 90%
   */
  const almostCompletedCollections = useMemo(() => {
    return collections
      .map((collection) => {
        // Get items from library that match the collection's TMDB IDs
        const collectionItems = items.filter((item) =>
          collection.tmdbIds.includes(item.tmdbId)
        );

        // Count watched items
        const watched = collectionItems.filter(
          (item) => item.status === "watched"
        ).length;

        // Count unwatched items:
        // - Items in library with status "to_watch" or "watching"
        // - Items not in library at all
        const unwatchedInLibrary = collectionItems.filter(
          (item) => item.status === "to_watch" || item.status === "watching"
        ).length;
        const notInLibrary = collection.tmdbIds.length - collectionItems.length;
        const unwatched = unwatchedInLibrary + notInLibrary;

        // Calculate completion percentage
        const totalItems = collection.tmdbIds.length;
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
          totalItems > 0 && (unwatched <= 2 || completionPercentage > 90)
      )
      .sort((a, b) => {
        // Sort by completion percentage (highest first), then by unwatched count (lowest first)
        if (b.completionPercentage !== a.completionPercentage) {
          return b.completionPercentage - a.completionPercentage;
        }
        return a.unwatched - b.unwatched;
      });
  }, [collections, items]);

  /**
   * Handles clicking on a collection card
   */
  const handleCollectionClick = (collectionId: string) => {
    navigate(`/collections/${collectionId}`);
  };

  return (
    <CollapsibleSection
      title="Almost Completed Collections"
      count={almostCompletedCollections.length}
      defaultExpanded={true}
      icon="fa-check-circle"
    >
      {almostCompletedCollections.length > 0 ? (
        <div className="almost-completed-collections__grid">
          {almostCompletedCollections.map(
            ({ collection, unwatched, completionPercentage }) => (
              <div
                key={collection.id}
                className="almost-completed-collections__card"
                onClick={() => handleCollectionClick(collection.id)}
              >
                <div className="almost-completed-collections__header">
                  <h3 className="almost-completed-collections__title">
                    {collection.name}
                  </h3>
                  {collection.pinned && (
                    <i className="fas fa-thumbtack almost-completed-collections__pin-icon" />
                  )}
                </div>
                <div className="almost-completed-collections__progress">
                  <div className="almost-completed-collections__progress-bar">
                    <div
                      className="almost-completed-collections__progress-fill"
                      style={{ width: `${completionPercentage}%` }}
                    />
                  </div>
                  <div className="almost-completed-collections__stats">
                    <span className="almost-completed-collections__stat">
                      {completionPercentage}% Complete
                    </span>
                    <span className="almost-completed-collections__stat">
                      {unwatched} left
                    </span>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      ) : (
        <div className="almost-completed-collections__empty">
          <i className="fas fa-check-circle almost-completed-collections__empty-icon" />
          <p className="almost-completed-collections__empty-text">
            No collections are almost completed yet
          </p>
          <p className="almost-completed-collections__empty-description">
            Collections with 2 or fewer unwatched items or over 90% completion will appear here
          </p>
        </div>
      )}
    </CollapsibleSection>
  );
}

