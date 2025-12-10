import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ROUTES } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import { useLibraryItems } from "../../features/library";
import {
  AddItemToRankingModal,
  CreateRankingModal,
  DeleteRankingModal,
  RemoveItemFromRankingModal,
  ShareRankingModal,
} from "../../features/rankings";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import type { Item } from "../../state/item";
import type { Ranking } from "../../state/ranking";
import { ErrorHandler } from "../../utils/errorHandler";
import { RankedSection } from "./components/RankedSection";
import { RankingDetailHeader } from "./components/RankingDetailHeader";
import { UnrankedSection } from "./components/UnrankedSection";
import { useRankingDragDrop } from "./hooks/useRankingDragDrop";
import { PageWrapper } from "../page-wrapper";
import "./ranking-detail.scss";

/**
 * RankingDetail page component
 * Displays a single ranking with native HTML5 drag-and-drop reordering
 */
export function RankingDetail() {
  const { rankingId } = useParams<{ rankingId: string }>();
  const navigate = useNavigate();
  const {
    userData,
    rankings: cachedRankings,
    shareRequests,
    allUsers,
    refreshRankings,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const toast = useToast();

  /**
   * Creates a map of tmdbId to library item for quick lookup
   * Used to determine if items in shared rankings exist in the user's library
   */
  const libraryItemsMap = useMemo(() => {
    const map = new Map<number, Item>();
    items.forEach((item) => {
      map.set(item.tmdbId, item);
    });
    return map;
  }, [items]);

  /**
   * Find the cached ranking using useMemo to prevent unnecessary re-computations
   */
  const cachedRanking = useMemo(() => {
    if (!rankingId) {
      return null;
    }
    return cachedRankings.find((r) => r.id === rankingId) || null;
  }, [rankingId, cachedRankings]);

  const [ranking, setRanking] = useState<Ranking | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [removeItemId, setRemoveItemId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isRemovingFromRanked, setIsRemovingFromRanked] = useState(true);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  /**
   * Determines if the ranking is shared (user is recipient)
   */
  const isShared = useMemo(() => {
    if (!rankingId || !userData) {
      return false;
    }
    return shareRequests.some(
      (req) =>
        req.status === "accepted" &&
        req.rankingId === rankingId &&
        req.toUserId === userData.id &&
        !req.deleted
    );
  }, [rankingId, userData, shareRequests]);

  /**
   * Gets the user who shared the ranking
   */
  const sharedBy = useMemo(() => {
    if (!rankingId || !userData || !isShared) {
      return null;
    }
    const shareRequest = shareRequests.find(
      (req) =>
        req.status === "accepted" &&
        req.rankingId === rankingId &&
        req.toUserId === userData.id &&
        !req.deleted
    );
    if (!shareRequest) {
      return null;
    }
    return allUsers.find((u) => u.id === shareRequest.fromUserId) || null;
  }, [rankingId, userData, isShared, shareRequests, allUsers]);

  /**
   * Gets share count (for owned rankings)
   */
  const shareCount = useMemo(() => {
    if (!rankingId || !userData) {
      return 0;
    }
    return shareRequests.filter(
      (req) =>
        (req.status === "accepted" || req.status === "pending") &&
        req.fromUserId === userData.id &&
        req.rankingId === rankingId &&
        !req.deleted
    ).length;
  }, [rankingId, userData, shareRequests]);

  /**
   * Determines if the ranking is owned by the current user
   */
  const isOwned = useMemo(() => {
    if (!ranking || !userData) {
      return false;
    }
    return ranking.userId === userData.id && !isShared;
  }, [ranking, userData, isShared]);

  /**
   * Updates ranking from cache when cached ranking is found
   * Data is always loaded when this component renders
   */
  useEffect(() => {
    if (!rankingId) {
      setRanking(null);
      return;
    }

    // Data is always loaded, so use cached ranking or set to null if not found
    if (cachedRanking) {
      setRanking(cachedRanking);
    } else {
      // Ranking not found in cache
      setRanking(null);
    }
  }, [rankingId, cachedRanking]);

  /**
   * Gets ranking items in order
   */
  const rankingItems = useMemo(() => {
    if (!ranking) {
      return [];
    }

    const itemMap = new Map(items.map((item) => [item.tmdbId, item]));
    return ranking.items.map((metadata) => {
      const item = itemMap.get(metadata.tmdbId);
      return item
        ? { id: item.id, tmdbId: metadata.tmdbId, title: metadata.title }
        : { id: `ranking-item-${metadata.tmdbId}`, tmdbId: metadata.tmdbId, title: metadata.title };
    });
  }, [ranking, items]);

  /**
   * Gets unranked items (items in the ranking but not yet ranked)
   * Sorted alphabetically by title
   */
  const unrankedItems = useMemo((): Item[] => {
    if (!ranking) {
      return [];
    }

    const unrankedMetadata = ranking.unrankedItems || [];
    const itemMap = new Map(items.map((item) => [item.tmdbId, item]));
    const unranked = unrankedMetadata.map((metadata) => {
      const item = itemMap.get(metadata.tmdbId);
      // Use library item if available, otherwise create Item-like object from metadata
      return item || {
        id: `ranking-item-${metadata.tmdbId}`,
        tmdbId: metadata.tmdbId,
        title: metadata.title,
        posterPath: metadata.posterPath,
        mediaType: metadata.mediaType,
        releaseDate: metadata.releaseDate,
        runtime: metadata.runtime,
        episodeRunTime: metadata.episodeRunTime,
        genres: metadata.genres,
        status: "to_watch" as const,
      };
    });

    // Sort alphabetically by title
    // Type assertion needed because we create minimal Item-like objects from metadata
    return unranked.sort((a, b) => a.title.localeCompare(b.title)) as Item[];
  }, [ranking, items]);

  /**
   * Use drag and drop hook
   */
  const {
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
  } = useRankingDragDrop({
    ranking,
    rankingItems,
    unrankedItems,
    items,
    onRankingUpdate: setRanking,
  });

  /**
   * Handles refreshing ranking data after item is added
   */
  const handleItemAdded = async () => {
    if (!rankingId) {
      return;
    }
    // Refresh library items first to ensure new items are available
    await refreshItems();
    // Refresh rankings in DataContext - the cached ranking will be updated automatically
    await refreshRankings();
  };

  /**
   * Handles opening the remove item confirmation modal
   */
  const handleRemoveItemClick = (itemId: string, fromRanked: boolean) => {
    setRemoveItemId(itemId);
    setIsRemovingFromRanked(fromRanked);
  };

  /**
   * Handles removing an item from ranked section
   */
  const handleRemoveRankedItem = async () => {
    if (!ranking || !removeItemId) {
      return;
    }

    const item = rankingItems.find((i) => i.id === removeItemId);
    if (!item) {
      setRemoveItemId(null);
      return;
    }

    try {
      setIsRemoving(true);
      await FirestoreService.updateRanking(ranking.id, {
        items: ranking.items.filter((metadata) => metadata.tmdbId !== item.tmdbId),
      });

      // Refresh rankings in DataContext - the cached ranking will be updated automatically
      await refreshRankings();
      setRemoveItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Remove Item from Ranking");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsRemoving(false);
    }
  };

  /**
   * Handles removing an item from unranked section
   */
  const handleRemoveUnrankedItem = async () => {
    if (!ranking || !removeItemId) {
      return;
    }

    const item = unrankedItems.find((i) => i.id === removeItemId);
    if (!item) {
      setRemoveItemId(null);
      return;
    }

    try {
      setIsRemoving(true);
      await FirestoreService.updateRanking(ranking.id, {
        unrankedItems: (ranking.unrankedItems || []).filter(
          (metadata) => metadata.tmdbId !== item.tmdbId
        ),
      });

      // Refresh rankings in DataContext - the cached ranking will be updated automatically
      await refreshRankings();
      setRemoveItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Remove Item from Ranking");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsRemoving(false);
    }
  };

  /**
   * Gets the title of the item being removed
   */
  const getRemoveItemTitle = (): string => {
    if (!removeItemId) {
      return "";
    }
    const item = isRemovingFromRanked
      ? rankingItems.find((i) => i.id === removeItemId)
      : unrankedItems.find((i) => i.id === removeItemId);
    return item?.title ?? "Unknown";
  };

  /**
   * Handles editing the ranking name
   */
  const handleEditRanking = async (name: string) => {
    if (!ranking) {
      return;
    }
    try {
      await FirestoreService.updateRanking(ranking.id, { name });
      // Refresh rankings in DataContext - the cached ranking will be updated automatically
      await refreshRankings();
      setIsEditModalOpen(false);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Edit Ranking");
      toast(errorMessage, "error");
      throw error;
    }
  };

  /**
   * Handles deleting the ranking
   */
  const handleDeleteRanking = async () => {
    if (!ranking) {
      return;
    }
    try {
      setIsDeleting(true);
      await FirestoreService.deleteRanking(ranking.id);
      // Refresh rankings in DataContext so RankingCard components on other pages update
      await refreshRankings();
      navigate(ROUTES.RANKINGS);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Ranking");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles sharing the ranking
   */
  const handleShare = () => {
    setIsShareModalOpen(true);
  };

  /**
   * Handles removing a shared ranking
   */
  const handleRemoveShared = async () => {
    if (!ranking || !userData) {
      return;
    }

    try {
      const shareRequest = shareRequests.find(
        (req) =>
          req.status === "accepted" &&
          req.rankingId === ranking.id &&
          req.toUserId === userData.id &&
          !req.deleted
      );

      if (shareRequest) {
        await FirestoreService.unshareCollection(
          undefined,
          ranking.id,
          shareRequest.fromUserId,
          userData.id
        );
        await refreshRankings();
        toast("Ranking removed from your rankings", "success");
        navigate(ROUTES.RANKINGS);
      }
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Remove Shared Ranking");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles share modal close
   */
  const handleShareClose = async () => {
    setIsShareModalOpen(false);
    await refreshRankings();
  };

  /**
   * Handles adding an item to the library from ranking metadata
   */
  const handleAddToLibrary = async (tmdbId: number, mediaType: "movie" | "tv") => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Find the item metadata in the ranking (check both ranked and unranked items)
    const itemMetadata = ranking?.items.find((item) => item.tmdbId === tmdbId) ||
      ranking?.unrankedItems?.find((item) => item.tmdbId === tmdbId);
    if (!itemMetadata) {
      throw new Error("Item not found in ranking");
    }

    // Enrich the item from TMDB to get full details
    const { TmdbService } = await import("../../services/tmdb");
    const enrichedItem = await TmdbService.enrichItemFromId(tmdbId, mediaType);

    // Create the item in the library
    const itemData: Omit<
      Item,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    > = {
      ...enrichedItem,
      status: "to_watch",
    };

    await FirestoreService.createItem(userData.id, itemData);
    await refreshItems();
  };

  if (!ranking) {
    return (
      <PageWrapper>
        <div className="ranking-detail">
          <div className="ranking-detail__not-found">
            <h2>Ranking not found</h2>
            <p>
              The ranking you're looking for doesn't exist or you don't have
              access to it.
            </p>
          </div>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="ranking-detail">
        <RankingDetailHeader
          ranking={ranking}
          onEdit={isOwned ? () => setIsEditModalOpen(true) : undefined}
          onAddItem={isOwned ? () => setIsAddModalOpen(true) : undefined}
          onDelete={isOwned ? () => setIsDeleteModalOpen(true) : undefined}
          onShare={isOwned ? handleShare : undefined}
          onRemoveShared={isShared ? handleRemoveShared : undefined}
          isShared={isShared}
          sharedBy={sharedBy}
          shareCount={shareCount}
        />

        <div className="ranking-detail__content">
          <RankedSection
            rankingItems={rankingItems}
            items={items}
            ranking={ranking}
            draggedItemId={draggedItemId}
            dragOverIndex={dragOverIndex}
            isDraggedFromUnranked={isDraggedFromUnranked}
            isDragging={isDragging}
            isShared={isShared}
            libraryItemsMap={isShared ? libraryItemsMap : undefined}
            onDragStart={isShared ? undefined : handleDragStart}
            onDragOver={isShared ? undefined : handleRankedItemDragOver}
            onDragLeave={isShared ? undefined : handleRankedItemDragLeave}
            onDrop={isShared ? undefined : handleDrop}
            onDragEnd={isShared ? undefined : handleDragEnd}
            onRankedSectionDragOver={isShared ? undefined : handleRankedSectionDragOver}
            onRankedSectionDrop={isShared ? undefined : handleRankedSectionDrop}
            onRankedSectionDragLeave={isShared ? undefined : handleRankedSectionDragLeave}
            onDelete={isShared ? undefined : (itemId) => handleRemoveItemClick(itemId, true)}
            onAddToLibrary={isShared ? handleAddToLibrary : undefined}
          />

          <UnrankedSection
            unrankedItems={unrankedItems}
            isDragging={isDragging}
            isDraggedFromUnranked={isDraggedFromUnranked}
            isShared={isShared}
            libraryItemsMap={isShared ? libraryItemsMap : undefined}
            onDragStart={isShared ? undefined : handleDragStart}
            onDragOver={isShared ? undefined : (e) => {
              // Only allow drop if dragging from ranked section
              if (!isDraggedFromUnranked) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }
            }}
            onDrop={isShared ? undefined : handleUnrankedDrop}
            onDragEnd={isShared ? undefined : handleDragEnd}
            onItemClick={isShared ? undefined : handleUnrankedItemClick}
            onDelete={isShared ? undefined : (itemId) => handleRemoveItemClick(itemId, false)}
            onAddToLibrary={isShared ? handleAddToLibrary : undefined}
            unrankedDropZoneRef={unrankedDropZoneRef}
          />
        </div>

        {isOwned && (
          <AddItemToRankingModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            ranking={ranking}
            onItemAdded={handleItemAdded}
          />
        )}

        {isOwned && ranking && (
          <ShareRankingModal
            isOpen={isShareModalOpen}
            onClose={handleShareClose}
            ranking={ranking}
          />
        )}

        <CreateRankingModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onCreate={handleEditRanking}
          initialName={ranking.name}
          isEditing={true}
        />

        <DeleteRankingModal
          isOpen={isDeleteModalOpen}
          rankingName={ranking.name}
          onClose={() => setIsDeleteModalOpen(false)}
          onDelete={handleDeleteRanking}
          isDeleting={isDeleting}
        />

        <RemoveItemFromRankingModal
          isOpen={removeItemId !== null}
          itemTitle={getRemoveItemTitle()}
          onClose={() => setRemoveItemId(null)}
          onRemove={
            isRemovingFromRanked
              ? handleRemoveRankedItem
              : handleRemoveUnrankedItem
          }
          isRemoving={isRemoving}
        />
      </div>
    </PageWrapper>
  );
}
