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
  mediaType?: "movie" | "tv";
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
      // Find metadata for the dragged item from unranked items
      const draggedMetadata = ranking.unrankedItems?.find((m) => {
        if (m.tmdbId !== draggedItem.tmdbId) {
          return false;
        }
        if (draggedItem.mediaType === "movie") {
          return true;
        }
        return m.seasonNumber === draggedItem.seasonNumber;
      });
      if (!draggedMetadata) {
        throw new Error("Item metadata not found in unranked items");
      }

      // Filter out the specific item (tmdbId + seasonNumber for TV shows)
      const filteredUnrankedItems = (ranking.unrankedItems || []).filter((m) => {
        if (m.tmdbId !== draggedItem.tmdbId) {
          return true;
        }
        if (draggedItem.mediaType === "movie") {
          return false;
        }
        return m.seasonNumber !== draggedItem.seasonNumber;
      });

      // Add to end of ranked items
      await FirestoreService.updateRanking(ranking.id, {
        items: [...ranking.items, draggedMetadata],
        unrankedItems: filteredUnrankedItems,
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
        // Find metadata for the dragged item from unranked items (match by tmdbId and seasonNumber for TV shows)
        const draggedMetadata = ranking.unrankedItems?.find((m) => {
          if (m.tmdbId !== draggedItem.tmdbId) {
            return false;
          }
          // For movies, tmdbId match is sufficient
          if (draggedItem.mediaType === "movie") {
            return true;
          }
          // For TV shows, must also match seasonNumber
          return m.seasonNumber === draggedItem.seasonNumber;
        });
        if (!draggedMetadata) {
          throw new Error("Item metadata not found in unranked items");
        }

        // Insert at the drop index
        const newItems = [...ranking.items];
        newItems.splice(dropIndex, 0, draggedMetadata);

        // Filter out only the specific item (tmdbId + seasonNumber for TV shows)
        const filteredUnrankedItems = (ranking.unrankedItems || []).filter((m) => {
          if (m.tmdbId !== draggedItem.tmdbId) {
            return true;
          }
          // For movies, tmdbId match is sufficient to remove
          if (draggedItem.mediaType === "movie") {
            return false;
          }
          // For TV shows, only remove if seasonNumber matches
          return m.seasonNumber !== draggedItem.seasonNumber;
        });

        await FirestoreService.updateRanking(ranking.id, {
          items: newItems,
          unrankedItems: filteredUnrankedItems,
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
      // Find metadata from ranking.items (match by tmdbId and seasonNumber for TV shows)
      const metadata = ranking.items.find((m) => {
        if (m.tmdbId !== item.tmdbId) {
          return false;
        }
        if (item.mediaType === "movie") {
          return true;
        }
        return m.seasonNumber === item.seasonNumber;
      });
      if (metadata) {
        return metadata;
      }
      // If not found, create minimal metadata from item (shouldn't happen, but fallback)
      const libraryItem = items.find((i) => {
        if (i.tmdbId !== item.tmdbId) {
          return false;
        }
        if (item.mediaType === "movie") {
          return true;
        }
        return i.seasonNumber === item.seasonNumber;
      });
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
        mediaType: item.mediaType || "movie",
        releaseDate: null,
        genres: [],
        ...(item.seasonNumber !== undefined && { seasonNumber: item.seasonNumber }),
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
      // Find metadata for the dragged item (match by tmdbId and seasonNumber for TV shows)
      const draggedMetadata = ranking.items.find((m) => {
        if (m.tmdbId !== draggedItem.tmdbId) {
          return false;
        }
        if (draggedItem.mediaType === "movie") {
          return true;
        }
        return m.seasonNumber === draggedItem.seasonNumber;
      });
      if (!draggedMetadata) {
        throw new Error("Item metadata not found");
      }

      // Filter out the specific item (tmdbId + seasonNumber for TV shows)
      const filteredItems = ranking.items.filter((m) => {
        if (m.tmdbId !== draggedItem.tmdbId) {
          return true;
        }
        if (draggedItem.mediaType === "movie") {
          return false;
        }
        return m.seasonNumber !== draggedItem.seasonNumber;
      });

      await FirestoreService.updateRanking(ranking.id, {
        items: filteredItems,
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
    // Find metadata matching both tmdbId and seasonNumber for TV shows
    const itemMetadata = unrankedMetadata.find((m) => {
      if (m.tmdbId !== unrankedItem.tmdbId) {
        return false;
      }
      // For movies, tmdbId match is sufficient
      if (unrankedItem.mediaType === "movie") {
        return true;
      }
      // For TV shows, must also match seasonNumber
      return m.seasonNumber === unrankedItem.seasonNumber;
    });
    if (!itemMetadata) {
      return;
    }

    try {
      // Filter out only the specific item (tmdbId + seasonNumber for TV shows)
      const filteredUnrankedItems = unrankedMetadata.filter((m) => {
        if (m.tmdbId !== unrankedItem.tmdbId) {
          return true;
        }
        // For movies, tmdbId match is sufficient to remove
        if (unrankedItem.mediaType === "movie") {
          return false;
        }
        // For TV shows, only remove if seasonNumber matches
        return m.seasonNumber !== unrankedItem.seasonNumber;
      });

      await FirestoreService.updateRanking(ranking.id, {
        items: [...ranking.items, itemMetadata],
        unrankedItems: filteredUnrankedItems,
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

