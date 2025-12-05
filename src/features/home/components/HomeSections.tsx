import { Poster } from "../../../components/poster";
import { CollapsibleSection } from "../../../components/collapsible-section";
import type { Item, ItemStatus } from "../../../state/item";
import "../styles/home-sections.scss";

/**
 * Home sections props
 */
type HomeSectionsProps = {
  /** Currently watching items */
  currentlyWatching: Item[];
  /** Recently added items */
  recentlyAdded: Item[];
  /** Handler for status change */
  onStatusChange?: (itemId: string, newStatus: ItemStatus) => Promise<void>;
  /** Handler for item deletion */
  onDelete?: (itemId: string) => void;
};

/**
 * Home sections component
 * Displays currently watching shows and recently added items
 */
export function HomeSections({
  currentlyWatching,
  recentlyAdded,
  onStatusChange,
  onDelete,
}: HomeSectionsProps) {
  return (
    <div className="home-sections">
      {/* Currently Watching Section */}
      {currentlyWatching.length > 0 && (
        <CollapsibleSection
          title="Currently Watching"
          count={currentlyWatching.length}
          defaultExpanded={true}
          icon="fa-play-circle"
        >
          <div className="home-sections__grid">
            {currentlyWatching.map((item) => (
              <Poster
                key={item.id}
                item={item}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
              />
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Recently Added Section */}
      {recentlyAdded.length > 0 && (
        <CollapsibleSection
          title="Recently Added"
          count={recentlyAdded.length}
          defaultExpanded={true}
          icon="fa-plus-circle"
        >
          <div className="home-sections__grid">
            {recentlyAdded.map((item) => (
              <Poster
                key={item.id}
                item={item}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
              />
            ))}
          </div>
        </CollapsibleSection>
      )}

      {/* Empty State */}
      {currentlyWatching.length === 0 && recentlyAdded.length === 0 && (
        <div className="home-sections__empty-state">
          <i className="fas fa-film home-sections__empty-icon" />
          <h3 className="home-sections__empty-title">Your Library is Empty</h3>
          <p className="home-sections__empty-text">
            Start building your collection by adding movies and TV series to
            your library.
          </p>
        </div>
      )}
    </div>
  );
}
