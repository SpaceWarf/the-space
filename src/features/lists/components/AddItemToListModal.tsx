import { useCallback, useContext } from "react";
import { AddItemModal as SharedAddItemModal } from "../../../components/add-item-modal";
import { isInLibrary } from "../../../components/add-item-modal/utils";
import { AuthContext } from "../../../contexts/AuthContext";
import { FirestoreService } from "../../../services/firestore";
import type { List } from "../../../state/list";
import { extractListItemMetadata } from "../../../state/list";
import type { TmdbEnrichedItem } from "../../../state/tmdb";
import { useLibraryItems } from "../../library";

type AddItemToListModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** The collection to add items to */
  list: List | null;
  /** Handler when items were added */
  onItemAdded: () => Promise<void>;
};

/**
 * AddItemToListModal component
 * Collection-destination wrapper around the shared add-item modal
 * If an item is not in the library, it is added to the library first
 */
export function AddItemToListModal({
  isOpen,
  onClose,
  list,
  onItemAdded,
}: AddItemToListModalProps) {
  const { user } = useContext(AuthContext);
  const { items, refreshItems } = useLibraryItems();

  const isExisting = useCallback(
    (tmdbId: number): boolean =>
      list?.items.some((entry) => entry.tmdbId === tmdbId) ?? false,
    [list]
  );

  const getExistingSeasons = useCallback(
    (item: TmdbEnrichedItem): Set<number> => {
      if (!list || item.mediaType !== "tv") {
        return new Set<number>();
      }
      return new Set(
        list.items.flatMap((entry) =>
          entry.tmdbId === item.tmdbId && entry.seasonNumber !== undefined
            ? [entry.seasonNumber]
            : []
        )
      );
    },
    [list]
  );

  const getNotice = useCallback(
    (item: TmdbEnrichedItem, selectedSeasons: number[]): string | null => {
      const inLibrary = isInLibrary(item, selectedSeasons, items);
      if (inLibrary) {
        return null;
      }
      return "This item is not in your library. Adding it to the collection will also add it to your library.";
    },
    [items]
  );

  const handleAddItem = useCallback(
    async (item: TmdbEnrichedItem, seasonNumber?: number): Promise<void> => {
      if (!user || !list) {
        throw new Error("Collection not found.");
      }

      // Fetch the latest collection to ensure we have current state
      const currentList = await FirestoreService.getList(list.id);
      if (!currentList) {
        throw new Error("Collection not found.");
      }

      if (seasonNumber === undefined) {
        // For movies, add as a single item
        if (!isInLibrary(item, [], items)) {
          await FirestoreService.createItem(user.uid, {
            ...item,
            status: "to_watch" as const,
          });
          await refreshItems();
        }

        const itemMetadata = extractListItemMetadata(item);
        const isDuplicate = currentList.items.some(
          (entry) => entry.tmdbId === itemMetadata.tmdbId
        );
        if (!isDuplicate) {
          await FirestoreService.updateList(list.id, {
            items: [...currentList.items, itemMetadata],
          });
          // Sync to linked rankings
          await FirestoreService.syncCollectionToRankings(
            list.id,
            itemMetadata
          );
        }
        return;
      }

      // For TV seasons, skip seasons already in the collection
      const isSeasonInList = currentList.items.some(
        (entry) =>
          entry.tmdbId === item.tmdbId && entry.seasonNumber === seasonNumber
      );
      if (isSeasonInList) {
        return;
      }

      // If this season is not in the library, add it first
      const isSeasonInLibrary = items.some(
        (entry) =>
          entry.tmdbId === item.tmdbId &&
          entry.mediaType === "tv" &&
          entry.seasonNumber === seasonNumber
      );
      if (!isSeasonInLibrary) {
        await FirestoreService.createItem(user.uid, {
          ...item,
          seasonNumber,
          status: "to_watch" as const,
        });
        await refreshItems();
      }

      const itemMetadata = extractListItemMetadata({ ...item, seasonNumber });
      await FirestoreService.updateList(list.id, {
        items: [...currentList.items, itemMetadata],
      });
      // Sync to linked rankings
      await FirestoreService.syncCollectionToRankings(list.id, itemMetadata);
    },
    [user, list, items, refreshItems]
  );

  return (
    <SharedAddItemModal
      isOpen={isOpen}
      onClose={onClose}
      destination="collection"
      onAddItem={handleAddItem}
      onAdded={onItemAdded}
      isExisting={isExisting}
      getExistingSeasons={getExistingSeasons}
      getNotice={getNotice}
    />
  );
}

