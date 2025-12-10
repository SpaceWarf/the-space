import { useRef, useState } from "react";
import { useToast } from "../../../hooks";
import { FirestoreService } from "../../../services/firestore";
import type { Ranking } from "../../../state/ranking";
import type { Item } from "../../../state/item";
import type { ListItemMetadata } from "../../../state/list";
import { ErrorHandler } from "../../../utils/errorHandler";

type RankingItem = {
  id: string;
  tmdbId: number;
  title: string;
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
   * Handles drag start
   */
  const handleDragStart = (
    e: React.DragEvent,
    itemId: string,
    fromUnranked: boolean = false
  ) => {
    // Prevent drag if clicking on delete button
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest(".ranking-item__delete")) {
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
      // Find metadata for the dragged item from unranked items
      const draggedMetadata = ranking.unrankedItems?.find((m) => m.tmdbId === draggedItem.tmdbId);
      if (!draggedMetadata) {
        throw new Error("Item metadata not found in unranked items");
      }

      // Add to end of ranked items
      await FirestoreService.updateRanking(ranking.id, {
        items: [...ranking.items, draggedMetadata],
        unrankedItems: (ranking.unrankedItems || []).filter(
          (m) => m.tmdbId !== draggedItem.tmdbId
        ),
      });

      // Refresh ranking data
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        onRankingUpdate(updatedRanking);
      }
    } catch (error) {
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
        // Find metadata for the dragged item from unranked items
        const draggedMetadata = ranking.unrankedItems?.find((m) => m.tmdbId === draggedItem.tmdbId);
        if (!draggedMetadata) {
          throw new Error("Item metadata not found in unranked items");
        }

        // Insert at the drop index
        const newItems = [...ranking.items];
        newItems.splice(dropIndex, 0, draggedMetadata);

        await FirestoreService.updateRanking(ranking.id, {
          items: newItems,
          unrankedItems: (ranking.unrankedItems || []).filter(
            (m) => m.tmdbId !== draggedItem.tmdbId
          ),
        });

        // Refresh ranking data
        const updatedRanking = await FirestoreService.getRanking(ranking.id);
        if (updatedRanking) {
          onRankingUpdate(updatedRanking);
        }
      } catch (error) {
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
      // Find metadata from ranking.items
      const metadata = ranking.items.find((m) => m.tmdbId === item.tmdbId);
      if (metadata) {
        return metadata;
      }
      // If not found, create minimal metadata from item (shouldn't happen, but fallback)
      const libraryItem = items.find((i) => i.tmdbId === item.tmdbId);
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
        };
      }
      // Last resort - create minimal metadata
      return {
        tmdbId: item.tmdbId,
        posterPath: null,
        title: item.title,
        mediaType: "movie",
        releaseDate: null,
        genres: [],
      };
    });

    try {
      await FirestoreService.updateRanking(ranking.id, {
        items: newItems,
      });

      // Refresh ranking data
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        onRankingUpdate(updatedRanking);
      }
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Reorder Ranking");
      toast(errorMessage, "error");
    } finally {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
    }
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
      // Find metadata for the dragged item
      const draggedMetadata = ranking.items.find((m) => m.tmdbId === draggedItem.tmdbId);
      if (!draggedMetadata) {
        throw new Error("Item metadata not found");
      }

      await FirestoreService.updateRanking(ranking.id, {
        items: ranking.items.filter((m) => m.tmdbId !== draggedItem.tmdbId),
        unrankedItems: [
          ...(ranking.unrankedItems || []),
          draggedMetadata,
        ],
      });

      // Refresh ranking data
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        onRankingUpdate(updatedRanking);
      }
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Move Item to Unranked");
      toast(errorMessage, "error");
    } finally {
      setDraggedItemId(null);
      setIsDraggedFromUnranked(false);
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
    const itemMetadata = unrankedMetadata.find((m) => m.tmdbId === unrankedItem.tmdbId);
    if (!itemMetadata) {
      return;
    }

    try {
      await FirestoreService.updateRanking(ranking.id, {
        items: [...ranking.items, itemMetadata],
        unrankedItems: unrankedMetadata.filter((m) => m.tmdbId !== unrankedItem.tmdbId),
      });

      // Refresh ranking data
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        onRankingUpdate(updatedRanking);
      }
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Add Item to Ranking");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles drag over on ranked item
   */
  const handleRankedItemDragOver = (index: number) => {
    // Only set drag over if not dragging from unranked
    if (!isDraggedFromUnranked) {
      setDragOverIndex(index);
    }
  };

  /**
   * Handles drag leave on ranked item
   */
  const handleRankedItemDragLeave = () => {
    // Only clear drag over if not dragging from unranked
    if (!isDraggedFromUnranked) {
      setDragOverIndex(null);
    }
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
  };
}

