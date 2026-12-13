import { useCallback, useContext } from "react";
import { AddItemModal as SharedAddItemModal } from "../../../components/add-item-modal";
import { isInLibrary } from "../../../components/add-item-modal/utils";
import { AuthContext } from "../../../contexts/AuthContext";
import { FirestoreService } from "../../../services/firestore";
import type { Ranking } from "../../../state/ranking";
import { extractListItemMetadata } from "../../../state/list";
import type { TmdbEnrichedItem } from "../../../state/tmdb";
import { useLibraryItems } from "../../library";

type AddItemToRankingModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** The ranking to add items to */
  ranking: Ranking | null;
  /** Handler when items were added */
  onItemAdded: () => Promise<void>;
};

/**
 * AddItemToRankingModal component
 * Ranking-destination wrapper around the shared add-item modal
 * If an item is not in the library, it is added to the library first
 */
export function AddItemToRankingModal({
  isOpen,
  onClose,
  ranking,
  onItemAdded,
}: AddItemToRankingModalProps) {
  const { user } = useContext(AuthContext);
  const { items, refreshItems } = useLibraryItems();

  const isExisting = useCallback(
    (tmdbId: number): boolean => {
      if (!ranking) {
        return false;
      }
      return (
        ranking.items.some((entry) => entry.tmdbId === tmdbId) ||
        (ranking.unrankedItems?.some((entry) => entry.tmdbId === tmdbId) ??
          false)
      );
    },
    [ranking]
  );

  const getExistingSeasons = useCallback(
    (item: TmdbEnrichedItem): Set<number> => {
      if (!ranking || item.mediaType !== "tv") {
        return new Set<number>();
      }
      const existing = new Set<number>();
      [
        ...(ranking.items || []),
        ...(ranking.unrankedItems || []),
      ].forEach((entry) => {
        if (entry.tmdbId === item.tmdbId && entry.seasonNumber !== undefined) {
          existing.add(entry.seasonNumber);
        }
      });
      return existing;
    },
    [ranking]
  );

  const getNotice = useCallback(
    (item: TmdbEnrichedItem, selectedSeasons: number[]): string | null => {
      if (isInLibrary(item, selectedSeasons, items)) {
        return null;
      }
      return "This item is not in your library. Adding it to the ranking will also add it to your library.";
    },
    [items]
  );

  const handleAddItem = useCallback(
    async (item: TmdbEnrichedItem, seasonNumber?: number): Promise<void> => {
      if (!user || !ranking) {
        throw new Error("Ranking not found.");
      }

      // Get the latest ranking to check for duplicates
      const currentRanking = await FirestoreService.getRanking(ranking.id);
      if (!currentRanking) {
        throw new Error("Ranking not found.");
      }

      if (seasonNumber !== undefined) {
        // For TV seasons, skip seasons already in the ranking
        const isDuplicate =
          currentRanking.items.some(
            (entry) =>
              entry.tmdbId === item.tmdbId &&
              entry.seasonNumber === seasonNumber
          ) ||
          (currentRanking.unrankedItems?.some(
            (entry) =>
              entry.tmdbId === item.tmdbId && entry.seasonNumber === seasonNumber
          ) ??
            false);
        if (isDuplicate) {
          return;
        }

        // If this season is not in the library, add it first
        const seasonInLibrary = items.some(
          (entry) =>
            entry.tmdbId === item.tmdbId &&
            entry.mediaType === item.mediaType &&
            entry.seasonNumber === seasonNumber
        );
        if (!seasonInLibrary) {
          await FirestoreService.createItem(user.uid, {
            ...item,
            status: "to_watch" as const,
            seasonNumber,
          });
          await refreshItems();
        }

        const itemMetadata = extractListItemMetadata({
          ...item,
          seasonNumber,
        });
        await FirestoreService.updateRanking(ranking.id, {
          unrankedItems: [
            ...(currentRanking.unrankedItems || []),
            itemMetadata,
          ],
        });
        return;
      }

      // For movies, add as a single item
      if (!isInLibrary(item, [], items)) {
        await FirestoreService.createItem(user.uid, {
          ...item,
          status: "to_watch" as const,
        });
        await refreshItems();
      }

      const isDuplicate =
        currentRanking.items.some((entry) => entry.tmdbId === item.tmdbId) ||
        (currentRanking.unrankedItems?.some(
          (entry) => entry.tmdbId === item.tmdbId
        ) ??
          false);
      if (isDuplicate) {
        return;
      }

      const itemMetadata = extractListItemMetadata(item);
      await FirestoreService.updateRanking(ranking.id, {
        unrankedItems: [...(currentRanking.unrankedItems || []), itemMetadata],
      });
    },
    [user, ranking, items, refreshItems]
  );

  return (
    <SharedAddItemModal
      isOpen={isOpen}
      onClose={onClose}
      destination="ranking"
      onAddItem={handleAddItem}
      onAdded={onItemAdded}
      isExisting={isExisting}
      getExistingSeasons={getExistingSeasons}
      getNotice={getNotice}
    />
  );
}
