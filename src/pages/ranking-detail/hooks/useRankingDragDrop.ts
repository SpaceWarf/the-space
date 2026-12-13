import { useRef, useState } from "react";
import { useToast } from "../../../hooks";
import { FirestoreService } from "../../../services/firestore";
import type { Ranking } from "../../../state/ranking";
import type { Item } from "../../../state/item";
import {
  filterOutListItemMetadata,
  findListItemMetadata,
  type ListItemMetadata,
} from "../../../state/list";
import { ErrorHandler } from "../../../utils/errorHandler";

type RankingItem = {
  id: string;
  tmdbId: number;
  title: string;
  mediaType: "movie" | "tv";
  seasonNumber?: number;
};

type UseRankingDragDropProps = {
  ranking: Ranking | null;
  rankingItems: RankingItem[];
  unrankedItems: RankingItem[];
  items: Item[];
  onRankingUpdate: (ranking: Ranking) => void;
};

/**
 * Hook for managing drag and drop functionality in RankingDetail
 *
 * Mutations are optimistic: the new order is applied to local state
 * immediately, the Firestore write happens in the background, and a failed
 * write reverts the local state and toasts. The realtime cache (DataContext)
 * reconciles the optimistic state once the write lands.
 */
export function useRankingDragDrop({
  ranking,
  rankingItems,
  unrankedItems,
  items,
  onRankingUpdate,
}: UseRankingDragDropProps) {
  const toast = useToast();
  const unrankedDropZoneRef = useRef<HTMLDivElement>(null);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [isDraggedFromUnranked, setIsDraggedFromUnranked] = useState(false);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  /**
   * Persists a ranking change optimistically: applies the update to local
   * state first (so the UI reacts immediately), writes to Firestore, and on
   * failure reverts the local state and toasts the error.
   * @param updates - The ranking fields to change (items / unrankedItems)
   * @param errorContext - The ErrorHandler context for the failure toast
   */
  const persistRankingUpdate = async (
    updates: Partial<Pick<Ranking, "items" | "unrankedItems">>,
    errorContext: string
  ): Promise<void> => {
    if (!ranking) {
      return;
    }
    const previousRanking = ranking;
    // Optimistic: reflect the change before the write settles.
    onRankingUpdate({ ...previousRanking, ...updates });
    try {
      await FirestoreService.updateRanking(ranking.id, updates);
    } catch (error) {
      // Revert to the pre-mutation state and surface the error.
      onRankingUpdate(previousRanking);
      const errorMessage = ErrorHandler.handle(error, errorContext);
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles drag start
   */
  const handleDragStart = (
    e: React.DragEvent,
    itemId: string,
    fromUnranked: boolean = false
  ) => {
    // Prevent drag if clicking on delete button
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest(".media-tile__delete")) {
      e.preventDefault();
      return;
    }

    setDraggedItemId(itemId);
    setIsDraggedFromUnranked(fromUnranked);
    setIsDragging(true);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", itemId);
    // Set drag image
    if (e.currentTarget instanceof HTMLElement) {
      e.dataTransfer.setDragImage(e.currentTarget, 0, 0);
    }
  };

  /**
   * Handles drag over on ranked section container
   */
  const handleRankedSectionDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    // If dragging from unranked, allow drop on the section
    if (isDraggedFromUnranked) {
      // If there are ranked items, set drag over to the last index
      if (rankingItems.length > 0) {
        setDragOverIndex(rankingItems.length);
      } else {
        setDragOverIndex(0);
      }
    }
  };

  /**
   * Handles drop on ranked section container (for empty section or end of list)
   */
  const handleRankedSectionDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverIndex(null);
    setIsDragging(false);

    if (!ranking || !draggedItemId || !isDraggedFromUnranked) {
      return;
    }

    const draggedItem = unrankedItems.find((item) => item.id === draggedItemId);
    if (!draggedItem) {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
      return;
    }

    try {
      // Find metadata for the dragged item from unranked items (shared
      // identity match: tmdbId + seasonNumber for TV shows)
      const draggedMetadata = findListItemMetadata(
        ranking.unrankedItems ?? [],
        draggedItem
      );
      if (!draggedMetadata) {
        throw new Error("Item metadata not found in unranked items");
      }

      // Filter out the specific item via the shared identity helpers
      const filteredUnrankedItems = filterOutListItemMetadata(
        ranking.unrankedItems ?? [],
        draggedItem
      );

      // Add to end of ranked items (optimistic)
      await persistRankingUpdate(
        {
          items: [...ranking.items, draggedMetadata],
          unrankedItems: filteredUnrankedItems,
        },
        "Add Item to Ranking"
      );
    } catch (error) {
      // Only the metadata guard above throws here; write failures are handled
      // (and reverted) inside persistRankingUpdate.
      const errorMessage = ErrorHandler.handle(error, "Add Item to Ranking");
      toast(errorMessage, "error");
    } finally {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
    }
  };

  /**
   * Handles drop on ranked item
   */
  const handleDrop = async (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    setDragOverIndex(null);
    setIsDragging(false);

    if (!ranking || !draggedItemId) {
      return;
    }

    // If dragging from unranked, insert at the drop index
    if (isDraggedFromUnranked) {
      const draggedItem = unrankedItems.find(
        (item) => item.id === draggedItemId
      );
      if (!draggedItem) {
        setDraggedItemId(null);
        setIsDraggedFromUnranked(false);
        return;
      }

      try {
        // Find metadata for the dragged item from unranked items (shared
        // identity match: tmdbId + seasonNumber for TV shows)
        const draggedMetadata = findListItemMetadata(
          ranking.unrankedItems ?? [],
          draggedItem
        );
        if (!draggedMetadata) {
          throw new Error("Item metadata not found in unranked items");
        }

        // Insert at the drop index
        const newItems = [...ranking.items];
        newItems.splice(dropIndex, 0, draggedMetadata);

        // Filter out only the specific item via the shared identity helpers
        const filteredUnrankedItems = filterOutListItemMetadata(
          ranking.unrankedItems ?? [],
          draggedItem
        );

        await persistRankingUpdate(
          {
            items: newItems,
            unrankedItems: filteredUnrankedItems,
          },
          "Add Item to Ranking"
        );
      } catch (error) {
        // Only the metadata guard above throws here; write failures are handled
        // (and reverted) inside persistRankingUpdate.
        const errorMessage = ErrorHandler.handle(error, "Add Item to Ranking");
        toast(errorMessage, "error");
      } finally {
        setDraggedItemId(null);
        setIsDraggedFromUnranked(false);
      }
      return;
    }

    // Otherwise, handle reordering within ranked items
    const draggedItem = rankingItems.find((item) => item.id === draggedItemId);
    if (!draggedItem) {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
      return;
    }

    const currentIndex = rankingItems.findIndex(
      (item) => item.id === draggedItemId
    );
    if (currentIndex === -1 || currentIndex === dropIndex) {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
      return;
    }

    // Reorder items - find metadata for each item in the new order
    const newRankingItems = [...rankingItems];
    newRankingItems.splice(currentIndex, 1);
    newRankingItems.splice(dropIndex, 0, draggedItem);
    const newItems: ListItemMetadata[] = newRankingItems.map((item) => {
      // Find metadata from ranking.items via the shared identity match
      const metadata = findListItemMetadata(ranking.items, item);
      if (metadata) {
        return metadata;
      }
      // If not found, create minimal metadata from item (shouldn't happen, but fallback)
      const libraryItem = findListItemMetadata(items, item);
      if (libraryItem) {
        return {
          tmdbId: libraryItem.tmdbId,
          posterPath: libraryItem.posterPath,
          title: libraryItem.title,
          mediaType: libraryItem.mediaType,
          releaseDate: libraryItem.releaseDate,
          genres: libraryItem.genres,
          ...(libraryItem.runtime !== undefined && { runtime: libraryItem.runtime }),
          ...(libraryItem.episodeRunTime !== undefined && { episodeRunTime: libraryItem.episodeRunTime }),
          ...(libraryItem.seasonNumber !== undefined && { seasonNumber: libraryItem.seasonNumber }),
        };
      }
      // Last resort - create minimal metadata
      return {
        tmdbId: item.tmdbId,
        posterPath: null,
        title: item.title,
        mediaType: item.mediaType,
        releaseDate: null,
        genres: [],
        ...(item.seasonNumber !== undefined && { seasonNumber: item.seasonNumber }),
      };
    });

    // Reorder optimistically; a failed write reverts and toasts.
    await persistRankingUpdate({ items: newItems }, "Reorder Ranking");
    setDraggedItemId(null);
    setIsDraggedFromUnranked(false);
  };

  /**
   * Handles drop on unranked section
   */
  const handleUnrankedDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    // Only allow dropping ranked items into unranked section
    if (!ranking || !draggedItemId || isDraggedFromUnranked) {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
      return;
    }

    const draggedItem = rankingItems.find((item) => item.id === draggedItemId);
    if (!draggedItem) {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
      return;
    }

    try {
      // Find metadata for the dragged item via the shared identity match
      const draggedMetadata = findListItemMetadata(ranking.items, draggedItem);
      if (!draggedMetadata) {
        throw new Error("Item metadata not found");
      }

      // Filter out the specific item via the shared identity helpers
      const filteredItems = filterOutListItemMetadata(ranking.items, draggedItem);

      await persistRankingUpdate(
        {
          items: filteredItems,
          unrankedItems: [
            ...(ranking.unrankedItems || []),
            draggedMetadata,
          ],
        },
        "Move Item to Unranked"
      );
    } catch (error) {
      // Only the metadata guard above throws here; write failures are handled
      // (and reverted) inside persistRankingUpdate.
      const errorMessage = ErrorHandler.handle(error, "Move Item to Unranked");
      toast(errorMessage, "error");
    } finally {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
    }
  };

  /**
   * Moves a ranked item up or down by one position and persists the new order.
   * Provides an accessible, touch-friendly alternative to drag-and-drop.
   */
  const handleMoveRankedItem = async (
    itemId: string,
    direction: "up" | "down"
  ) => {
    if (!ranking) {
      return;
    }
    const currentIndex = rankingItems.findIndex((item) => item.id === itemId);
    if (currentIndex === -1) {
      return;
    }
    const targetIndex =
      direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= ranking.items.length) {
      return;
    }

    // rankingItems is derived in-order from ranking.items, so indices align.
    const newItems = [...ranking.items];
    const [moved] = newItems.splice(currentIndex, 1);
    newItems.splice(targetIndex, 0, moved);

    try {
      await FirestoreService.updateRanking(ranking.id, { items: newItems });
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        onRankingUpdate(updatedRanking);
      }
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Reorder Ranking");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles drag end
   */
  const handleDragEnd = () => {
    setDraggedItemId(null);
    setIsDraggedFromUnranked(false);
    setDragOverIndex(null);
    setIsDragging(false);
  };

  /**
   * Handles clicking an unranked item - adds it to the end of ranked items
   */
  const handleUnrankedItemClick = async (itemId: string) => {
    if (!ranking) {
      return;
    }

    // Find the unranked item by ID (works for both library items and synthetic IDs)
    const unrankedItem = unrankedItems.find((item) => item.id === itemId);
    if (!unrankedItem) {
      return;
    }

    const unrankedMetadata = ranking.unrankedItems || [];
    // Find metadata via the shared identity match (tmdbId + seasonNumber for TV)
    const itemMetadata = findListItemMetadata(unrankedMetadata, unrankedItem);
    if (!itemMetadata) {
      return;
    }

    // Filter out only the specific item via the shared identity helpers
    const filteredUnrankedItems = filterOutListItemMetadata(
      unrankedMetadata,
      unrankedItem
    );

    // Optimistic; a failed write reverts and toasts.
    await persistRankingUpdate(
      {
        items: [...ranking.items, itemMetadata],
        unrankedItems: filteredUnrankedItems,
      },
      "Add Item to Ranking"
    );
  };

  /**
   * Handles drag over on ranked item
   */
  const handleRankedItemDragOver = (index: number) => {
    // Set drag over index for both ranked-to-ranked and unranked-to-ranked drags
    setDragOverIndex(index);
  };

  /**
   * Handles drag leave on ranked item
   */
  const handleRankedItemDragLeave = () => {
    // Clear drag over index when leaving a ranked item
    setDragOverIndex(null);
  };

  /**
   * Handles drag leave on ranked section
   */
  const handleRankedSectionDragLeave = () => {
    if (isDraggedFromUnranked) {
      setDragOverIndex(null);
    }
  };

  return {
    unrankedDropZoneRef,
    draggedItemId,
    isDraggedFromUnranked,
    dragOverIndex,
    isDragging,
    handleDragStart,
    handleRankedSectionDragOver,
    handleRankedSectionDrop,
    handleRankedSectionDragLeave,
    handleRankedItemDragOver,
    handleRankedItemDragLeave,
    handleDrop,
    handleUnrankedDrop,
    handleDragEnd,
    handleUnrankedItemClick,
    handleMoveRankedItem,
  };
}

