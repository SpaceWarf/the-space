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
            No TV series currently being watched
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
            No items added in the last week
          </div>
        )}
      </CollapsibleSection>
    </div>
  );
}
