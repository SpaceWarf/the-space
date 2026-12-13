import { useCallback } from "react";
import { AddItemModal as SharedAddItemModal } from "../../../../components/add-item-modal";
import type { Item } from "../../../../state/item";
import type { TmdbEnrichedItem } from "../../../../state/tmdb";

/**
 * Add item modal props
 */
type AddItemModalProps = {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
  /** Handler when an item (or one TV season) is added */
  onAddItem: (
    item: TmdbEnrichedItem,
    seasonNumber?: number
  ) => Promise<void>;
  /** Existing items in the library to check for duplicates */
  existingItems: Item[];
};

/**
 * Add item modal component
 * Library-destination wrapper around the shared add-item modal
 */
export function AddItemModal({
  isOpen,
  onClose,
  onAddItem,
  existingItems,
}: AddItemModalProps) {
  const isExisting = useCallback(
    (tmdbId: number, mediaType: "movie" | "tv"): boolean =>
      existingItems.some(
        (item) => item.tmdbId === tmdbId && item.mediaType === mediaType
      ),
    [existingItems]
  );

  const getExistingSeasons = useCallback(
    (item: TmdbEnrichedItem): Set<number> => {
      if (item.mediaType !== "tv") {
        return new Set<number>();
      }
      return new Set(
        existingItems.flatMap((entry) =>
          entry.tmdbId === item.tmdbId &&
          entry.mediaType === "tv" &&
          entry.seasonNumber !== undefined
            ? [entry.seasonNumber]
            : []
        )
      );
    },
    [existingItems]
  );

  return (
    <SharedAddItemModal
      isOpen={isOpen}
      onClose={onClose}
      destination="library"
      onAddItem={onAddItem}
      isExisting={isExisting}
      getExistingSeasons={getExistingSeasons}
    />
  );
}
