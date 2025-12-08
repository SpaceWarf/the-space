import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Spinner } from "../../components/spinner/spinner";
import { AuthContext } from "../../contexts/AuthContext";
import { useLibraryItems } from "../../features/library";
import {
  AddItemToRankingModal,
  CreateRankingModal,
  DeleteRankingModal,
  RankingItem,
  RemoveItemFromRankingModal,
} from "../../features/rankings";
import { FirestoreService } from "../../services/firestore";
import type { Ranking } from "../../state/ranking";
import { PageWrapper } from "../page-wrapper";
import "./ranking-detail.scss";

/**
 * RankingDetail page component
 * Displays a single ranking with native HTML5 drag-and-drop reordering
 */
export function RankingDetail() {
  const { rankingId } = useParams<{ rankingId: string }>();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const { items, refreshItems } = useLibraryItems();
  const [ranking, setRanking] = useState<Ranking | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [removeItemId, setRemoveItemId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isRemovingFromRanked, setIsRemovingFromRanked] = useState(true);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [isDraggedFromUnranked, setIsDraggedFromUnranked] = useState(false);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const unrankedDropZoneRef = useRef<HTMLDivElement>(null);

  /**
   * Fetches ranking data
   */
  useEffect(() => {
    const fetchRanking = async () => {
      if (!rankingId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const rankingData = await FirestoreService.getRanking(rankingId);
        setRanking(rankingData);
      } catch (error) {
        console.error("Failed to fetch ranking:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRanking();
  }, [rankingId]);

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
      // Add to end of ranked items
      await FirestoreService.updateRanking(ranking.id, {
        tmdbIds: [...ranking.tmdbIds, draggedItem.tmdbId],
        unrankedTmdbIds: (ranking.unrankedTmdbIds || []).filter(
          (id) => id !== draggedItem.tmdbId
        ),
      });

      // Refresh ranking data
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        setRanking(updatedRanking);
      }
    } catch (error) {
      console.error("Failed to add item to ranking:", error);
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
        // Insert at the drop index
        const newTmdbIds = [...ranking.tmdbIds];
        newTmdbIds.splice(dropIndex, 0, draggedItem.tmdbId);

        await FirestoreService.updateRanking(ranking.id, {
          tmdbIds: newTmdbIds,
          unrankedTmdbIds: (ranking.unrankedTmdbIds || []).filter(
            (id) => id !== draggedItem.tmdbId
          ),
        });

        // Refresh ranking data
        const updatedRanking = await FirestoreService.getRanking(ranking.id);
        if (updatedRanking) {
          setRanking(updatedRanking);
        }
      } catch (error) {
        console.error("Failed to add item to ranking:", error);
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

    // Reorder items
    const newRankingItems = [...rankingItems];
    newRankingItems.splice(currentIndex, 1);
    newRankingItems.splice(dropIndex, 0, draggedItem);
    const newTmdbIds = newRankingItems.map((item) => item.tmdbId);

    try {
      await FirestoreService.updateRanking(ranking.id, {
        tmdbIds: newTmdbIds,
      });

      // Refresh ranking data
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        setRanking(updatedRanking);
      }
    } catch (error) {
      console.error("Failed to reorder ranking:", error);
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
      await FirestoreService.updateRanking(ranking.id, {
        tmdbIds: ranking.tmdbIds.filter((id) => id !== draggedItem.tmdbId),
        unrankedTmdbIds: [
          ...(ranking.unrankedTmdbIds || []),
          draggedItem.tmdbId,
        ],
      });

      // Refresh ranking data
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        setRanking(updatedRanking);
      }
    } catch (error) {
      console.error("Failed to move item to unranked:", error);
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
    if (!ranking || !user) {
      return;
    }

    const item = items.find((i) => i.id === itemId);
    if (!item) {
      return;
    }

    const unrankedTmdbIds = ranking.unrankedTmdbIds || [];
    if (!unrankedTmdbIds.includes(item.tmdbId)) {
      return;
    }

    try {
      await FirestoreService.updateRanking(ranking.id, {
        tmdbIds: [...ranking.tmdbIds, item.tmdbId],
        unrankedTmdbIds: unrankedTmdbIds.filter((id) => id !== item.tmdbId),
      });

      // Refresh ranking data
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        setRanking(updatedRanking);
      }
    } catch (error) {
      console.error("Failed to add item to ranking:", error);
    }
  };

  /**
   * Handles refreshing ranking data after item is added
   */
  const handleItemAdded = async () => {
    if (!rankingId) {
      return;
    }
    await refreshItems();
    const updatedRanking = await FirestoreService.getRanking(rankingId);
    if (updatedRanking) {
      setRanking(updatedRanking);
    }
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

      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        setRanking(updatedRanking);
      }
      setRemoveItemId(null);
    } catch (error) {
      console.error("Failed to remove item from ranking:", error);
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

      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        setRanking(updatedRanking);
      }
      setRemoveItemId(null);
    } catch (error) {
      console.error("Failed to remove item from ranking:", error);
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
      const updatedRanking = await FirestoreService.getRanking(ranking.id);
      if (updatedRanking) {
        setRanking(updatedRanking);
      }
      setIsEditModalOpen(false);
    } catch (error) {
      console.error("Failed to edit ranking:", error);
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
      navigate("/rankings");
    } catch (error) {
      console.error("Failed to delete ranking:", error);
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
        <div className="ranking-detail__header">
          <div className="ranking-detail__header-left">
            <button
              type="button"
              className="ranking-detail__back-button"
              onClick={() => navigate("/rankings")}
              aria-label="Back to rankings"
              title="Back to rankings"
            >
              <i className="fas fa-arrow-left" />
            </button>
            <h1 className="ranking-detail__title">
              {ranking.name}
              <button
                type="button"
                className="ranking-detail__edit-button"
                onClick={() => setIsEditModalOpen(true)}
                aria-label="Edit ranking name"
                title="Edit ranking name"
              >
                <i className="fas fa-pen" />
              </button>
            </h1>
          </div>
          <div className="ranking-detail__header-actions">
            <button
              type="button"
              className="ranking-detail__add-button"
              onClick={() => setIsAddModalOpen(true)}
            >
              <i className="fas fa-plus" />
              <span>Add Item</span>
            </button>
            {ranking.listId && (
              <button
                type="button"
                className="ranking-detail__collection-button"
                onClick={() => navigate(`/collections/${ranking.listId}`)}
              >
                <i className="fas fa-list" />
                <span>View Collection</span>
              </button>
            )}
            <button
              type="button"
              className="ranking-detail__delete-button"
              onClick={() => setIsDeleteModalOpen(true)}
            >
              <i className="fas fa-trash" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        <div className="ranking-detail__content">
          <div
            className={`ranking-detail__ranked-section ${
              isDraggedFromUnranked && isDragging
                ? "ranking-detail__ranked-section--drag-over"
                : ""
            }`}
            onDragOver={handleRankedSectionDragOver}
            onDrop={handleRankedSectionDrop}
            onDragLeave={() => {
              if (isDraggedFromUnranked) {
                setDragOverIndex(null);
              }
            }}
          >
            <h2 className="ranking-detail__section-title">
              <span>Ranked Items</span>
              <span className="ranking-detail__section-hint">
                (Drag to reorder)
              </span>
            </h2>
            {rankingItems.length > 0 ? (
              <div className="ranking-detail__items">
                {rankingItems.map((item, index) => {
                  const libraryItem = items.find((i) => i.id === item.id);
                  if (!libraryItem) {
                    return null;
                  }
                  const isDragged = draggedItemId === item.id;
                  const isDragOver = dragOverIndex === index;

                  return (
                    <div
                      key={item.id}
                      className={`ranking-detail__item ${
                        isDragged ? "ranking-detail__item--dragging" : ""
                      } ${isDragOver ? "ranking-detail__item--drag-over" : ""}`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item.id, false)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        e.dataTransfer.dropEffect = "move";
                        setDragOverIndex(index);
                      }}
                      onDragLeave={(e) => {
                        e.stopPropagation();
                        // Only clear drag over if not dragging from unranked
                        if (!isDraggedFromUnranked) {
                          setDragOverIndex(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleDrop(e, index);
                      }}
                      onDragEnd={handleDragEnd}
                    >
                      <RankingItem
                        item={libraryItem}
                        onDelete={() => handleRemoveItemClick(item.id, true)}
                        rank={index + 1}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="ranking-detail__empty">
                <p>No items in this ranking yet. Add items to get started!</p>
              </div>
            )}
          </div>

          <div
            className={`ranking-detail__unranked-section ${
              isDragging && !isDraggedFromUnranked
                ? "ranking-detail__unranked-section--drag-over"
                : ""
            }`}
            ref={unrankedDropZoneRef}
            onDragOver={(e) => {
              // Only allow drop if dragging from ranked section
              if (!isDraggedFromUnranked) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }
            }}
            onDrop={handleUnrankedDrop}
            onDragLeave={() => {}}
          >
            <h2 className="ranking-detail__section-title">
              <span>Unranked Items</span>
              {unrankedItems.length > 0 && (
                <span className="ranking-detail__section-hint">
                  (Click or drag to add)
                </span>
              )}
            </h2>
            {unrankedItems.length > 0 ? (
              <div className="ranking-detail__unranked-grid">
                {unrankedItems.map((item) => (
                  <div
                    key={item.id}
                    className="ranking-detail__unranked-item"
                    draggable
                    onDragStart={(e) => handleDragStart(e, item.id, true)}
                    onDragEnd={handleDragEnd}
                    onClick={() => handleUnrankedItemClick(item.id)}
                  >
                    <RankingItem
                      item={item}
                      onDelete={() => handleRemoveItemClick(item.id, false)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="ranking-detail__unranked-section-empty">
                  Drop items here to unrank them
                </div>
                <div className="ranking-detail__empty">
                  <p>
                    No unranked items. Add items to the ranking to see them
                    here, or drag ranked items here to unrank them.
                  </p>
                </div>
              </>
            )}
          </div>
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
