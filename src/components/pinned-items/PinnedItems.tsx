import { ListCard } from "../../features/lists/components/ListCard";
import { RankingCard } from "../../features/rankings/components/RankingCard";
import type { List } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import { HomeSection } from "../../features/home/components/HomeSection";
import "./pinned-items.scss";

/**
 * Pinned items props
 */
type PinnedItemsProps = {
  /** Pinned collections */
  pinnedCollections: List[];
  /** Pinned rankings */
  pinnedRankings: Ranking[];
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
 * Pinned items component
 * Displays pinned collections and rankings together
 */
export function PinnedItems({
  pinnedCollections,
  pinnedRankings,
  onEditCollection,
  onDeleteCollection,
  onTogglePinCollection,
  onEditRanking,
  onDeleteRanking,
  onTogglePinRanking,
}: PinnedItemsProps) {
  const totalPinned = pinnedCollections.length + pinnedRankings.length;

  if (totalPinned === 0) {
    return null;
  }

  return (
    <HomeSection
      title="Pinned"
      count={totalPinned}
      icon="fa-thumbtack"
    >
      <div className="pinned-items">
        <div className="pinned-items__masonry">
          {pinnedCollections.map((collection) => (
            <div key={collection.id} className="pinned-items__item">
              <ListCard
                list={collection}
                onEdit={onEditCollection || (() => {})}
                onDelete={onDeleteCollection || (() => {})}
                onTogglePin={onTogglePinCollection || (() => {})}
              />
            </div>
          ))}
          {pinnedRankings.map((ranking) => (
            <div key={ranking.id} className="pinned-items__item">
              <RankingCard
                ranking={ranking}
                onEdit={onEditRanking || (() => {})}
                onDelete={onDeleteRanking || (() => {})}
                onTogglePin={onTogglePinRanking || (() => {})}
              />
            </div>
          ))}
        </div>
      </div>
    </HomeSection>
  );
}

