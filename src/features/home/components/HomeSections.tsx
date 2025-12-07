import { Poster } from "../../../components/poster";
import { CollapsibleSection } from "../../../components/collapsible-section";
import type { Item, ItemStatus } from "../../../state/item";
import type { List } from "../../../state/list";
import { AlmostCompletedCollections } from "./AlmostCompletedCollections";
import "../styles/home-sections.scss";

/**
 * Home sections props
 */
type HomeSectionsProps = {
  /** Currently watching items */
  currentlyWatching: Item[];
  /** Recently added items */
  recentlyAdded: Item[];
  /** All collections */
  collections?: List[];
  /** All library items (for calculating collection completion) */
  items: Item[];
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
  collections,
  items,
  onStatusChange,
  onDelete,
}: HomeSectionsProps) {
  return (
    <div className="home-sections">
      {/* Almost Completed Collections Section */}
      {collections && (
        <AlmostCompletedCollections collections={collections} items={items} />
      )}

      {/* Currently Watching Section */}
      <CollapsibleSection
        title="Currently Watching"
        count={currentlyWatching.length}
        defaultExpanded={true}
        icon="fa-play-circle"
      >
        {currentlyWatching.length > 0 ? (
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
        ) : (
          <div className="home-sections__empty">
            <i className="fas fa-play-circle home-sections__empty-icon" />
            <p className="home-sections__empty-text">
              No TV series currently being watched
            </p>
            <p className="home-sections__empty-description">
              Start watching a TV series to see it here
            </p>
          </div>
        )}
      </CollapsibleSection>

      {/* Recently Added Section */}
      <CollapsibleSection
        title="Recently Added"
        count={recentlyAdded.length}
        defaultExpanded={true}
        icon="fa-plus-circle"
      >
        {recentlyAdded.length > 0 ? (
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
        ) : (
          <div className="home-sections__empty">
            <i className="fas fa-plus-circle home-sections__empty-icon" />
            <p className="home-sections__empty-text">
              No items added in the last week
            </p>
            <p className="home-sections__empty-description">
              Add new movies or TV series to your library to see them here
            </p>
          </div>
        )}
      </CollapsibleSection>
    </div>
  );
}
