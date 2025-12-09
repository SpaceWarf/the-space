import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Spinner } from "../../components/spinner/spinner";
import { ROUTES } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import { useLibraryItems } from "../../features/library";
import {
  AddItemToRankingModal,
  CreateRankingModal,
  DeleteRankingModal,
  RemoveItemFromRankingModal,
} from "../../features/rankings";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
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
    rankings: cachedRankings,
    rankingsLoaded,
    refreshRankings,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const toast = useToast();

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
  const [loading, setLoading] = useState(!rankingsLoaded || !cachedRanking);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [removeItemId, setRemoveItemId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isRemovingFromRanked, setIsRemovingFromRanked] = useState(true);

  /**
   * Updates ranking from cache when cached ranking is found or cache is loaded
   */
  useEffect(() => {
    if (!rankingId) {
      setRanking(null);
      setLoading(false);
      return;
    }

    // If cache is loaded, use cached ranking or set to null if not found
    if (rankingsLoaded) {
      if (cachedRanking) {
        setRanking(cachedRanking);
        setLoading(false);
      } else {
        // Ranking not found in cache - this shouldn't happen if rankings were loaded properly
        setRanking(null);
        setLoading(false);
      }
    } else {
      // Cache not loaded yet, keep loading state
      setLoading(true);
    }
  }, [rankingId, rankingsLoaded, cachedRanking]);

  /**
   * Gets ranking items in order
   */
  const rankingItems = useMemo(() => {
    if (!ranking) {
      return [];
    }

    const itemMap = new Map(items.map((item) => [item.tmdbId, item]));
    return ranking.tmdbIds
      .map((tmdbId) => {
        const item = itemMap.get(tmdbId);
        return item ? { id: item.id, tmdbId, title: item.title } : null;
      })
      .filter(
        (item): item is { id: string; tmdbId: number; title: string } =>
          item !== null
      );
  }, [ranking, items]);

  /**
   * Gets unranked items (items in the ranking but not yet ranked)
   * Sorted alphabetically by title
   */
  const unrankedItems = useMemo(() => {
    if (!ranking) {
      return [];
    }

    const unrankedTmdbIds = ranking.unrankedTmdbIds || [];
    const itemMap = new Map(items.map((item) => [item.tmdbId, item]));
    const unranked = unrankedTmdbIds
      .map((tmdbId) => {
        const item = itemMap.get(tmdbId);
        return item || null;
      })
      .filter((item): item is (typeof items)[0] => item !== null);

    // Sort alphabetically by title
    return unranked.sort((a, b) => a.title.localeCompare(b.title));
  }, [items, ranking]);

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
        tmdbIds: ranking.tmdbIds.filter((id) => id !== item.tmdbId),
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
        unrankedTmdbIds: (ranking.unrankedTmdbIds || []).filter(
          (id) => id !== item.tmdbId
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

  if (loading) {
    return (
      <PageWrapper>
        <div className="ranking-detail-loading">
          <Spinner size="large" text="Loading ranking..." centered />
        </div>
      </PageWrapper>
    );
  }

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
          onEdit={() => setIsEditModalOpen(true)}
          onAddItem={() => setIsAddModalOpen(true)}
          onDelete={() => setIsDeleteModalOpen(true)}
        />

        <div className="ranking-detail__content">
          <RankedSection
            rankingItems={rankingItems}
            items={items}
            draggedItemId={draggedItemId}
            dragOverIndex={dragOverIndex}
            isDraggedFromUnranked={isDraggedFromUnranked}
            isDragging={isDragging}
            onDragStart={handleDragStart}
            onDragOver={handleRankedItemDragOver}
            onDragLeave={handleRankedItemDragLeave}
            onDrop={handleDrop}
            onDragEnd={handleDragEnd}
            onRankedSectionDragOver={handleRankedSectionDragOver}
            onRankedSectionDrop={handleRankedSectionDrop}
            onRankedSectionDragLeave={handleRankedSectionDragLeave}
            onDelete={(itemId) => handleRemoveItemClick(itemId, true)}
          />

          <UnrankedSection
            unrankedItems={unrankedItems}
            isDragging={isDragging}
            isDraggedFromUnranked={isDraggedFromUnranked}
            onDragStart={handleDragStart}
            onDragOver={(e) => {
              // Only allow drop if dragging from ranked section
              if (!isDraggedFromUnranked) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }
            }}
            onDrop={handleUnrankedDrop}
            onDragEnd={handleDragEnd}
            onItemClick={handleUnrankedItemClick}
            onDelete={(itemId) => handleRemoveItemClick(itemId, false)}
            unrankedDropZoneRef={unrankedDropZoneRef}
          />
        </div>

        <AddItemToRankingModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          ranking={ranking}
          onItemAdded={handleItemAdded}
        />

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
