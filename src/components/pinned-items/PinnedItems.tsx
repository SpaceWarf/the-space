import { EmptyState } from "../empty-state";
import type { List } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import type { User } from "../../state/user";
import "./pinned-items.scss";

/**
 * List with share information
 */
type ListWithShareInfo = List & {
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * ListCard component props type
 */
type ListCardProps = {
  list: List;
  onEdit?: (list: List) => void;
  onDelete?: (listId: string) => void;
  onTogglePin?: (listId: string, pinned: boolean) => void;
  onShare?: (list: List) => void;
  onRemoveShared?: (listId: string) => void;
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
 * RankingCard component props type
 */
type RankingCardProps = {
  ranking: Ranking;
  onEdit?: (ranking: Ranking) => void;
  onDelete?: (rankingId: string) => void;
  onTogglePin?: (rankingId: string, pinned: boolean) => void;
  onShare?: (ranking: Ranking) => void;
  onRemoveShared?: (rankingId: string) => void;
  isShared?: boolean;
  sharedBy?: User | null;
  shareCount?: number;
};

/**
 * HomeSection component props type
 */
type HomeSectionProps = {
  title: string;
  count: number;
  icon?: string;
  children: React.ReactNode;
};

/**
 * Pinned items props
 */
type PinnedItemsProps = {
  /** Pinned collections */
  pinnedCollections: ListWithShareInfo[];
  /** Pinned rankings */
  pinnedRankings: RankingWithShareInfo[];
  /** ListCard component */
  ListCard: React.ComponentType<ListCardProps>;
  /** RankingCard component */
  RankingCard: React.ComponentType<RankingCardProps>;
  /** HomeSection component */
  HomeSection: React.ComponentType<HomeSectionProps>;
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
};

/**
 * Pinned items component
 * Displays pinned collections and rankings together
 */
export function PinnedItems({
  pinnedCollections,
  pinnedRankings,
  ListCard,
  RankingCard,
  HomeSection,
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
}: PinnedItemsProps) {
  const totalPinned = pinnedCollections.length + pinnedRankings.length;

  return (
    <HomeSection
      title="Pinned"
      count={totalPinned}
      icon="fa-thumbtack"
    >
      {totalPinned > 0 ? (
        <div className="pinned-items">
          <div className="pinned-items__masonry">
            {pinnedCollections.map((collection) => (
              <div key={collection.id} className="pinned-items__item">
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
            {pinnedRankings.map((ranking) => (
              <div key={ranking.id} className="pinned-items__item">
                <RankingCard
                  ranking={ranking}
                  onEdit={onEditRanking}
                  onDelete={onDeleteRanking}
                  onTogglePin={onTogglePinRanking}
                  onShare={onShareRanking}
                  onRemoveShared={onRemoveSharedRanking}
                  isShared={ranking.isShared}
                  sharedBy={ranking.sharedBy}
                  shareCount={ranking.shareCount}
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <EmptyState
          icon="fa-thumbtack"
          title="No pinned items"
          description="Pin collections or rankings to see them here for quick access"
        />
      )}
    </HomeSection>
  );
}

