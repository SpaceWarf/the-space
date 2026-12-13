import { PinnedItems } from "../../../components/pinned-items";
import { Poster } from "../../../components/poster";
import type { Item, ItemStatus } from "../../../state/item";
import type { List } from "../../../state/list";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";
import { ListCard } from "../../lists/components/ListCard";
import { RankingCard } from "../../rankings/components/RankingCard";
import "../styles/home-sections.scss";
import { AlmostCompletedCollections } from "./AlmostCompletedCollections";
import { HomeSection } from "./HomeSection";

/**
 * List with share information
 */
type ListWithShareInfo = List & {
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * Ranking with share information
 */
type RankingWithShareInfo = Ranking & {
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * Home sections props
 */
type HomeSectionsProps = {
  /** Currently watching items (capped for display) */
  currentlyWatching: Item[];
  /** Total currently-watching items before the display cap (016 truncation badge) */
  currentlyWatchingTotal?: number;
  /** Recently added items (capped for display) */
  recentlyAdded: Item[];
  /** Total recently-added items before the display cap (016 truncation badge) */
  recentlyAddedTotal?: number;
  /** All collections */
  collections?: ListWithShareInfo[];
  /** All library items (for calculating collection completion) */
  items: Item[];
  /** Pinned collections */
  pinnedCollections?: ListWithShareInfo[];
  /** Pinned rankings */
  pinnedRankings?: RankingWithShareInfo[];
  /** Handler for status change */
  onStatusChange?: (itemId: string, newStatus: ItemStatus) => Promise<void>;
  /** Handler for item deletion */
  onDelete?: (itemId: string) => void;
  /** Collections available for the poster "Add to list" action */
  lists?: List[];
  /** Handler for adding a library item to a collection */
  onAddToList?: (listId: string, itemId: string) => Promise<void>;
  /** Handler for removing a library item from a collection (enables de-selecting current collections) */
  onRemoveFromList?: (listId: string, itemId: string) => Promise<void>;
  /** Rankings available for the poster "Add to ranking" action */
  rankings?: Ranking[];
  /** Handler for adding a library item to a ranking */
  onAddToRanking?: (rankingId: string, itemId: string) => Promise<void>;
  /** Handler for removing a library item from a ranking (enables de-selecting current rankings) */
  onRemoveFromRanking?: (rankingId: string, itemId: string) => Promise<void>;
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
  /** Handler for editing a ranking */
  onEditRanking?: (ranking: Ranking) => void;
  /** Handler for deleting a ranking */
  onDeleteRanking?: (rankingId: string) => void;
  /** Handler for toggling pin status of a ranking */
  onTogglePinRanking?: (rankingId: string, pinned: boolean) => void;
  /** Handler for sharing a ranking */
  onShareRanking?: (ranking: Ranking) => void;
  /** Handler for removing a shared ranking */
  onRemoveSharedRanking?: (rankingId: string) => void;
  /** Navigate to the library page with a "watching" filter */
  onNavigateWatching?: () => void;
  /** Navigate to the library page (recently added view all) */
  onNavigateRecentlyAdded?: () => void;
};

/**
 * Home sections component
 * Displays currently watching shows and recently added items
 * in a Jellyfin-style vertical layout (no card enclosures).
 */
export function HomeSections({
  currentlyWatching,
  currentlyWatchingTotal,
  recentlyAdded,
  recentlyAddedTotal,
  collections,
  items,
  pinnedCollections = [],
  pinnedRankings = [],
  onStatusChange,
  onDelete,
  lists,
  onAddToList,
  onRemoveFromList,
  rankings,
  onAddToRanking,
  onRemoveFromRanking,
  onEditCollection,
  onDeleteCollection,
  onTogglePinCollection,
  onShareCollection,
  onRemoveSharedCollection,
  onEditRanking,
  onDeleteRanking,
  onTogglePinRanking,
  onShareRanking,
  onRemoveSharedRanking,
  onNavigateWatching,
  onNavigateRecentlyAdded,
}: HomeSectionsProps) {
  return (
    <div className="home-sections">
      {/* Currently Watching Section */}
      {currentlyWatching.length > 0 && (
        <HomeSection
          title="Currently Watching"
          count={currentlyWatching.length}
          totalCount={currentlyWatchingTotal}
          icon="fa-play-circle"
          onViewAll={onNavigateWatching}
          viewAllLabel="View All"
          showScrollArrows
        >
          <div className="home-sections__row">
            {currentlyWatching.map((item) => (
              <Poster
                key={item.id}
                item={item}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                lists={lists}
                onAddToList={onAddToList}
                onRemoveFromList={onRemoveFromList}
                rankings={rankings}
                onAddToRanking={onAddToRanking}
                onRemoveFromRanking={onRemoveFromRanking}
              />
            ))}
          </div>
        </HomeSection>
      )}

      {/* Pinned Items Section */}
      {pinnedCollections.length > 0 || pinnedRankings.length > 0 ? (
        <PinnedItems
          pinnedCollections={pinnedCollections}
          pinnedRankings={pinnedRankings}
          ListCard={ListCard}
          RankingCard={RankingCard}
          HomeSection={HomeSection}
          onEditCollection={onEditCollection}
          onDeleteCollection={onDeleteCollection}
          onTogglePinCollection={onTogglePinCollection}
          onShareCollection={onShareCollection}
          onRemoveSharedCollection={onRemoveSharedCollection}
          onEditRanking={onEditRanking}
          onDeleteRanking={onDeleteRanking}
          onTogglePinRanking={onTogglePinRanking}
          onShareRanking={onShareRanking}
          onRemoveSharedRanking={onRemoveSharedRanking}
          showScrollArrows
        />
      ) : null}

      {/* Recently Added Section */}
      {recentlyAdded.length > 0 && (
        <HomeSection
          title="Recently Added"
          count={recentlyAdded.length}
          totalCount={recentlyAddedTotal}
          icon="fa-plus-circle"
          onViewAll={onNavigateRecentlyAdded}
          viewAllLabel="View All"
          showScrollArrows
        >
          <div className="home-sections__row">
            {recentlyAdded.map((item) => (
              <Poster
                key={item.id}
                item={item}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
                lists={lists}
                onAddToList={onAddToList}
                onRemoveFromList={onRemoveFromList}
                rankings={rankings}
                onAddToRanking={onAddToRanking}
                onRemoveFromRanking={onRemoveFromRanking}
              />
            ))}
          </div>
        </HomeSection>
      )}

      {/* Almost Completed Collections Section */}
      <AlmostCompletedCollections
        collections={collections || []}
        items={items}
        onEditCollection={onEditCollection}
        onDeleteCollection={onDeleteCollection}
        onTogglePinCollection={onTogglePinCollection}
        onShareCollection={onShareCollection}
        onRemoveSharedCollection={onRemoveSharedCollection}
      />
    </div>
  );
}
