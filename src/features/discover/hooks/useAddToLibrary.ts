import { useCallback, useContext } from "react";
import { DataContext } from "../../../contexts/DataContext";
import { FirestoreService } from "../../../services/firestore";
import { TmdbService } from "../../../services/tmdb";
import type { Item } from "../../../state/item";

/**
 * Provides a handler that adds a discovered title to the user's library by
 * enriching it from TMDB and persisting it to Firestore.
 * @returns An async add-to-library handler
 */
export function useAddToLibrary(): (
  tmdbId: number,
  mediaType: "movie" | "tv"
) => Promise<void> {
  const { userData, refreshItems } = useContext(DataContext);

  return useCallback(
    async (tmdbId: number, mediaType: "movie" | "tv"): Promise<void> => {
      if (!userData) {
        throw new Error("User not authenticated");
      }
      const enrichedItem = await TmdbService.enrichItemFromId(
        tmdbId,
        mediaType
      );
      const itemData: Omit<
        Item,
        "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
      > = {
        ...enrichedItem,
        status: "to_watch",
      };
      await FirestoreService.createItem(userData.id, itemData);
      await refreshItems();
    },
    [userData, refreshItems]
  );
}
