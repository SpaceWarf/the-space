import { PinnedItems } from "../../../components/pinned-items";
import { Poster } from "../../../components/poster";
import type { Item, ItemStatus } from "../../../state/item";
import type { List } from "../../../state/list";
import type { Ranking } from "../../../state/ranking";
import { ListCard } from "../../lists/components/ListCard";
import { RankingCard } from "../../rankings/components/RankingCard";
import "../styles/home-sections.scss";
import { AlmostCompletedCollections } from "./AlmostCompletedCollections";
import { HomeSection } from "./HomeSection";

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
  /** Pinned collections */
  pinnedCollections?: List[];
  /** Pinned rankings */
  pinnedRankings?: Ranking[];
  /** Handler for status change */
  onStatusChange?: (itemId: string, newStatus: ItemStatus) => Promise<void>;
  /** Handler for item deletion */
  onDelete?: (itemId: string) => void;
  /** Handler for editing a collection */
  onEditCollection?: (list: List) => void;
  /** Handler for deleting a collection */
  onDeleteCollection?: (listId: string) => void;
  /** Handler for toggling pin status of a collection */
  onTogglePinCollection?: (listId: string, pinned: boolean) => void;
  /** Handler for editing a ranking */
  onEditRanking?: (ranking: Ranking) => void;
  /** Handler for deleting a ranking */
  onDeleteRanking?: (rankingId: string) => void;
  /** Handler for toggling pin status of a ranking */
  onTogglePinRanking?: (rankingId: string, pinned: boolean) => void;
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
  pinnedCollections = [],
  pinnedRankings = [],
  onStatusChange,
  onDelete,
  onEditCollection,
  onDeleteCollection,
  onTogglePinCollection,
  onEditRanking,
  onDeleteRanking,
  onTogglePinRanking,
}: HomeSectionsProps) {
  return (
    <div className="home-sections">
      {/* Currently Watching Section */}
      <HomeSection
        title="Currently Watching"
        count={currentlyWatching.length}
        icon="fa-play-circle"
      >
        {currentlyWatching.length > 0 ? (
          <div className="home-sections__grid home-sections__grid--small">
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
      </HomeSection>

      {/* Pinned Items Section */}
      {(pinnedCollections.length > 0 || pinnedRankings.length > 0) && (
        <PinnedItems
          pinnedCollections={pinnedCollections}
          pinnedRankings={pinnedRankings}
          ListCard={ListCard}
          RankingCard={RankingCard}
          HomeSection={HomeSection}
          onEditCollection={onEditCollection}
          onDeleteCollection={onDeleteCollection}
          onTogglePinCollection={onTogglePinCollection}
          onEditRanking={onEditRanking}
          onDeleteRanking={onDeleteRanking}
          onTogglePinRanking={onTogglePinRanking}
        />
      )}

      {/* Almost Completed Collections Section */}
      {collections && (
        <AlmostCompletedCollections collections={collections} items={items} />
      )}

      {/* Recently Added Section */}
      <HomeSection
        title="Recently Added"
        count={recentlyAdded.length}
        icon="fa-plus-circle"
      >
        {recentlyAdded.length > 0 ? (
          <div className="home-sections__grid home-sections__grid--small">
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
      </HomeSection>
    </div>
  );
}
