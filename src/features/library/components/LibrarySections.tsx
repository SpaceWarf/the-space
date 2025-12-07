import type { Item, ItemStatus } from "../../../state/item";
import type { List } from "../../../state/list";
import { Poster } from "../../../components/poster";
import { CollapsibleSection } from "../../../components/collapsible-section";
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
  onDelete: (itemId: string) => void;
  /** Lists for adding item to list modal */
  lists?: List[];
  /** Whether lists are loading */
  listsLoading?: boolean;
  /** Handler for adding item to a list */
  onAddToList?: (listId: string, tmdbId: number) => Promise<void>;
  /** Status to expand (if provided, only this section will be expanded) */
  expandedStatus?: ItemStatus | null;
};

/**
 * Library sections component
 * Displays items grouped by status in collapsible sections
 */
export function LibrarySections({
  itemsByStatus,
  onStatusChange,
  onDelete,
  lists,
  listsLoading,
  onAddToList,
  expandedStatus,
}: LibrarySectionsProps) {
  return (
    <div className="library-sections">
      <CollapsibleSection
        title="To Watch"
        count={itemsByStatus.to_watch.length}
        defaultExpanded={expandedStatus ? expandedStatus === "to_watch" : true}
        icon="fa-clock"
      >
        {itemsByStatus.to_watch.length > 0 ? (
          <div className="library-sections__grid">
            {itemsByStatus.to_watch.map((item) => (
              <Poster
                key={item.id}
                item={item}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                lists={lists}
                listsLoading={listsLoading}
                onAddToList={onAddToList}
              />
            ))}
          </div>
        ) : (
          <div className="library-sections__empty">No items to watch</div>
        )}
      </CollapsibleSection>

      <CollapsibleSection
        title="Watching"
        count={itemsByStatus.watching.length}
        defaultExpanded={expandedStatus ? expandedStatus === "watching" : true}
        icon="fa-play-circle"
      >
        {itemsByStatus.watching.length > 0 ? (
          <div className="library-sections__grid">
            {itemsByStatus.watching.map((item) => (
              <Poster
                key={item.id}
                item={item}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                lists={lists}
                listsLoading={listsLoading}
                onAddToList={onAddToList}
              />
            ))}
          </div>
        ) : (
          <div className="library-sections__empty">
            No items currently watching
          </div>
        )}
      </CollapsibleSection>

      <CollapsibleSection
        title="Watched"
        count={itemsByStatus.watched.length}
        defaultExpanded={expandedStatus ? expandedStatus === "watched" : true}
        icon="fa-check-circle"
      >
        {itemsByStatus.watched.length > 0 ? (
          <div className="library-sections__grid">
            {itemsByStatus.watched.map((item) => (
              <Poster
                key={item.id}
                item={item}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                lists={lists}
                listsLoading={listsLoading}
                onAddToList={onAddToList}
              />
            ))}
          </div>
        ) : (
          <div className="library-sections__empty">No watched items</div>
        )}
      </CollapsibleSection>
    </div>
  );
}
