import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ROUTES } from "../../constants";
import { UI_CONSTANTS } from "../../constants/ui";
import { Button } from "../../components/button";
import { DataContext } from "../../contexts/DataContext";
import { useLibraryItems } from "../../features/library";
import {
  AddItemToRankingModal,
  CreateRankingModal,
  DeleteRankingModal,
  RemoveItemFromRankingModal,
  ShareRankingModal,
} from "../../features/rankings";
import {
  useEntityCrud,
  useItemMembership,
  useSharedEntities,
  useToast,
} from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import type { Item } from "../../state/item";
import type { Ranking } from "../../state/ranking";
import type { User } from "../../state/user";
import {
  filterOutListItemMetadata,
  findListItemMetadata,
  itemIdentityKey,
  rankingItemId,
  type ItemIdentity,
} from "../../state/list";
import { ErrorHandler } from "../../utils/errorHandler";
import { RankedSection } from "./components/RankedSection";
import { SegmentedControl } from "../../components/segmented-control";
import { Spinner } from "../../components/spinner/spinner";
import {
  ExportCsvModal,
  RANKING_EXPORT_COLUMNS,
  buildExportFilename,
} from "../../components/export-csv";
import { RankingDetailHeader } from "./components/RankingDetailHeader";
import { UnrankedSection } from "./components/UnrankedSection";
import { ReadOnlyRankingView } from "./components/ReadOnlyRankingView";
import { RecipientRankingsTabs } from "./components/RecipientRankingsTabs";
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
    rankingsLoaded,
    allUsers,
    refreshRankings,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const toast = useToast();

  /**
   * Shared item-membership handlers: identity matching (tmdbId + seasonNumber),
   * Firestore writes, refreshes, and error toasts. The message override keeps
   * this page's user-visible wording exactly.
   */
  const membership = useItemMembership({
    items,
    userData,
    refreshItems,
    refreshRankings,
    messages: {
      itemNotFound: "Item not found in ranking",
    },
  });

  /**
   * Shared ranking CRUD handlers (rename/remove/remove-shared) with the
   * standardized ErrorHandler + toast error handling.
   */
  const crud = useEntityCrud({
    kind: "ranking",
    userData,
    allUsers,
    refreshEntities: refreshRankings,
  });

  /**
   * Creates a map of item identity (tmdbId; tmdbId + seasonNumber for TV
   * shows) to library item for quick lookup, used to determine if items in
   * shared rankings exist in the user's library. The key format comes from
   * the shared itemIdentityKey helper.
   */
  const libraryItemsMap = useMemo(() => {
    const map = new Map<string, Item>();
    items.forEach((item) => {
      map.set(itemIdentityKey(item), item);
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
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [removeItemId, setRemoveItemId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isRemovingFromRanked, setIsRemovingFromRanked] = useState(true);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [recipientRanking, setRecipientRanking] = useState<Ranking | null>(null);
  const [recipientRankings, setRecipientRankings] = useState<Array<{ ranking: Ranking; user: User | null }>>([]);
  const [isLoadingRecipientRanking, setIsLoadingRecipientRanking] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<User[]>([]);
  // Owner view: the recipients' (sharees') rankings panel starts collapsed;
  // the panel-header toggle opens it (030).
  const [isRecipientRankingsExpanded, setIsRecipientRankingsExpanded] = useState(false);

  /**
   * Share metadata from the shared hook: accepted incoming shares (sharedMap)
   * and outgoing share counts (shareCountMap).
   */
  const { sharedMap, shareCountMap } = useSharedEntities("ranking");

  /**
   * Determines if the ranking is shared (user is recipient)
   */
  const isShared = useMemo(() => {
    if (!rankingId || !userData) {
      return false;
    }
    return sharedMap.has(rankingId);
  }, [rankingId, userData, sharedMap]);

  /**
   * Gets the user who shared the ranking
   */
  const sharedBy = useMemo(() => {
    if (!rankingId || !isShared) {
      return null;
    }
    const info = sharedMap.get(rankingId);
    if (!info) {
      return null;
    }
    return allUsers.find((u) => u.id === info.sharedBy) || null;
  }, [rankingId, isShared, sharedMap, allUsers]);

  /**
   * Gets share count (for owned rankings)
   */
  const shareCount = useMemo(() => {
    if (!rankingId || !userData) {
      return 0;
    }
    return shareCountMap.get(rankingId) ?? 0;
  }, [rankingId, userData, shareCountMap]);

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
   * Whether the owner's recipients'-rankings panel is visible. The owner view
   * collapses the sharees' rankings by default; the "My Ranking" header toggle
   * opens them (030). The recipient view (isShared) always shows the sender's
   * ranking and is unaffected.
   */
  const showRecipientRankings =
    isOwned && shareCount > 0 && isRecipientRankingsExpanded;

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
   * Subscribes to recipient rankings for owned rankings (sender's view) with real-time updates
   */
  useEffect(() => {
    if (!ranking || !isOwned || !userData) {
      setRecipientRankings([]);
      return;
    }

    /**
     * Updates recipient rankings with user data
     */
    const updateRecipientRankingsWithUsers = (recipientRankingsData: Ranking[]) => {
      const recipientRankingsWithUsers = recipientRankingsData.map((recipientRanking) => {
        const user = allUsers.find((u) => u.id === recipientRanking.userId) ?? null;
        return {
          ranking: recipientRanking,
          user,
        };
      });
      setRecipientRankings(recipientRankingsWithUsers);
    };

    /**
     * Sets up real-time subscription to recipient rankings
     */
    const unsubscribe = FirestoreService.subscribeToRecipientRankings(
      ranking.id,
      (recipientRankingsData) => {
        updateRecipientRankingsWithUsers(recipientRankingsData);
      }
    );

    /**
     * Cleanup subscription on unmount or when dependencies change
     */
    return () => {
      unsubscribe();
    };
  }, [ranking, isOwned, userData, allUsers]);

  /**
   * Loads recipient ranking for shared rankings (recipient's view)
   * Only loads existing recipient ranking, does not create one
   * Sets up real-time listener to update when parent ranking changes
   */
  useEffect(() => {
    if (!ranking || !isShared || !userData) {
      setRecipientRanking(null);
      setIsLoadingRecipientRanking(false);
      return;
    }

    let unsubscribe: (() => void) | undefined;

    const loadRecipientRanking = async () => {
      try {
        setIsLoadingRecipientRanking(true);
        const recipientRankingData = await FirestoreService.getRecipientRanking(
          userData.id,
          ranking.id
        );
        
        if (recipientRankingData) {
          setRecipientRanking(recipientRankingData);

          // Set up real-time listener for the recipient ranking
          unsubscribe = FirestoreService.subscribeToRanking(
            recipientRankingData.id,
            (updatedRanking) => {
              if (updatedRanking) {
                setRecipientRanking(updatedRanking);
              } else {
                // Ranking was deleted, clear it
                setRecipientRanking(null);
              }
            }
          );
        } else {
          // No recipient ranking exists
          setRecipientRanking(null);
        }
      } catch (error) {
        ErrorHandler.handle(error, "Load Recipient Ranking");
        setRecipientRanking(null);
      } finally {
        setIsLoadingRecipientRanking(false);
      }
    };

    loadRecipientRanking();

    // Cleanup on unmount or when dependencies change
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [ranking, isShared, userData]);

  /**
   * Gets the ranking to display/edit (recipient ranking for recipients, original for senders)
   */
  const displayRanking = useMemo(() => {
    if (isShared && recipientRanking) {
      return recipientRanking;
    }
    return ranking;
  }, [isShared, recipientRanking, ranking]);

  /**
   * Gets ranking items in order
   */
  const rankingItems = useMemo(() => {
    if (!displayRanking) {
      return [];
    }

    // Create a map keyed by the shared identity key (tmdbId; + seasonNumber for TV)
    const itemMap = new Map<string, Item>();
    items.forEach((item) => {
      itemMap.set(itemIdentityKey(item), item);
    });

    return displayRanking.items.map((metadata) => {
      const item = itemMap.get(itemIdentityKey(metadata));
      // Use the library item's id when available, otherwise the shared
      // synthetic-id format
      const itemId = item ? item.id : rankingItemId(metadata);

      return {
        id: itemId,
        tmdbId: metadata.tmdbId,
        title: metadata.title,
        mediaType: metadata.mediaType,
        seasonNumber: metadata.seasonNumber,
        posterPath: metadata.posterPath,
        releaseDate: metadata.releaseDate,
        runtime: metadata.runtime,
        episodeRunTime: metadata.episodeRunTime,
        genres: metadata.genres,
        status: "to_watch" as const,
        voteAverage: metadata.voteAverage,
      };
    });
  }, [displayRanking, items]);

  /**
   * Rows for the CSV export (024): the ranked items in ranking order,
   * each carrying its 1-based rank. Unranked items are not part of the
   * ranking's order, so they are not exported.
   */
  const exportRows = useMemo(
    () => rankingItems.map((item, index) => ({ ...item, rank: index + 1 })),
    [rankingItems]
  );

  /**
   * Gets unranked items (items in the ranking but not yet ranked)
   * Sorted alphabetically by title
   */
  const unrankedItems = useMemo((): Item[] => {
    if (!displayRanking) {
      return [];
    }

    const unrankedMetadata = displayRanking.unrankedItems || [];

    // Create a map keyed by the shared identity key (tmdbId; + seasonNumber for TV)
    const itemMap = new Map<string, Item>();
    items.forEach((item) => {
      itemMap.set(itemIdentityKey(item), item);
    });

    const unranked = unrankedMetadata.map((metadata) => {
      const item = itemMap.get(itemIdentityKey(metadata));
      // Use library item if available, otherwise create Item-like object from
      // metadata with the shared synthetic-id format
      return item || {
        id: rankingItemId(metadata),
        tmdbId: metadata.tmdbId,
        title: metadata.title,
        posterPath: metadata.posterPath,
        mediaType: metadata.mediaType,
        releaseDate: metadata.releaseDate,
        runtime: metadata.runtime,
        episodeRunTime: metadata.episodeRunTime,
        genres: metadata.genres,
        voteAverage: metadata.voteAverage ?? null,
        status: "to_watch" as const,
        userId: "",
        createdAt: new Date(),
        updatedAt: new Date(),
        deleted: false,
        imdbId: null,
        backdropPath: null,
        overview: "",
        popularity: 0,
        voteCount: 0,
        tagline: null,
        trailer: null,
        externalIds: {},
        numberOfEpisodes: null,
        numberOfSeasons: null,
        firstAirDate: null,
        lastAirDate: null,
        episodeCount: null,
        seasonNumber: metadata.seasonNumber,
      };
    });

    // Sort alphabetically by title
    // Type assertion needed because we create minimal Item-like objects from metadata
    return unranked.sort((a, b) => a.title.localeCompare(b.title)) as Item[];
  }, [displayRanking, items]);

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
    handleMoveRankedItem,
  } = useRankingDragDrop({
    ranking: displayRanking,
    rankingItems,
    unrankedItems,
    items,
    onRankingUpdate: (updatedRanking) => {
      if (isShared && recipientRanking) {
        setRecipientRanking(updatedRanking);
      } else {
        setRanking(updatedRanking);
      }
    },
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
    // Reload recipient ranking if viewing as recipient and it exists
    if (isShared && userData && ranking) {
      try {
        const recipientRankingData = await FirestoreService.getRecipientRanking(
          userData.id,
          ranking.id
        );
        if (recipientRankingData) {
          setRecipientRanking(recipientRankingData);
        }
      } catch (error) {
        ErrorHandler.handle(error, "Refresh Recipient Ranking");
      }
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
    if (!displayRanking || !removeItemId) {
      return;
    }

    const item = rankingItems.find((i) => i.id === removeItemId);
    if (!item) {
      setRemoveItemId(null);
      return;
    }

    try {
      setIsRemoving(true);
      
      // Filter out the specific item via the shared identity helpers
      const identity: ItemIdentity = {
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        seasonNumber: item.seasonNumber,
      };
      const filteredItems = filterOutListItemMetadata(
        displayRanking.items,
        identity
      );
      
      await FirestoreService.updateRanking(displayRanking.id, {
        items: filteredItems,
      });

      // Update local state using the same filteredItems to ensure consistency
      if (isShared && recipientRanking) {
        const updatedRanking = {
          ...recipientRanking,
          items: filteredItems,
        };
        setRecipientRanking(updatedRanking);
      } else if (ranking) {
        const updatedRanking = {
          ...ranking,
          items: filteredItems,
        };
        setRanking(updatedRanking);
      }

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
    if (!displayRanking || !removeItemId) {
      return;
    }

    const item = unrankedItems.find((i) => i.id === removeItemId);
    if (!item) {
      setRemoveItemId(null);
      return;
    }

    try {
      setIsRemoving(true);
      
      // Filter out the specific item via the shared identity helpers
      const identity: ItemIdentity = {
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        seasonNumber: item.seasonNumber,
      };
      const filteredUnrankedItems = filterOutListItemMetadata(
        displayRanking.unrankedItems || [],
        identity
      );
      
      await FirestoreService.updateRanking(displayRanking.id, {
        unrankedItems: filteredUnrankedItems,
      });

      // Update local state using the same filteredUnrankedItems to ensure consistency
      if (isShared && recipientRanking) {
        const updatedRanking = {
          ...recipientRanking,
          unrankedItems: filteredUnrankedItems,
        };
        setRecipientRanking(updatedRanking);
      } else if (ranking) {
        const updatedRanking = {
          ...ranking,
          unrankedItems: filteredUnrankedItems,
        };
        setRanking(updatedRanking);
      }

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
   * Handles editing the ranking name (rename lives in the shared CRUD hook,
   * which rethrows so the modal stays open on failure)
   */
  const handleEditRanking = async (name: string): Promise<void> => {
    if (!ranking) {
      return;
    }
    await crud.rename(ranking.id, name);
    setIsEditModalOpen(false);
  };

  /**
   * Handles opening delete modal - fetches share information
   */
  const handleDeleteClick = async (): Promise<void> => {
    if (!ranking || !userData) {
      return;
    }
    // getSharedWith resolves recipients (falling back to [] on failure so
    // the modal can still open)
    const recipients = await crud.getSharedWith(ranking.id);
    setSharedUsers(recipients);
    setIsDeleteModalOpen(true);
  };

  /**
   * Handles deleting the ranking
   */
  const handleDeleteRanking = async (): Promise<void> => {
    if (!ranking) {
      return;
    }
    try {
      setIsDeleting(true);
      await crud.remove(ranking.id);
      navigate(ROUTES.RANKINGS);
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
   * Handles removing a shared ranking. The shared CRUD hook removes the
   * accepted share request and toasts; this page navigates only on success.
   */
  const handleRemoveShared = async (): Promise<void> => {
    if (!ranking || !userData) {
      return;
    }
    const removed = await crud.removeShared(ranking.id);
    if (removed) {
      navigate(ROUTES.RANKINGS);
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
   * Handles adding an item to the library from ranking metadata. Identity
   * resolution + TMDB enrichment + library write live in the shared hook.
   */
  const handleAddToLibrary = async (
    tmdbId: number,
    mediaType: "movie" | "tv",
    seasonNumber?: number
  ): Promise<void> => {
    const identity: ItemIdentity = { tmdbId, mediaType, seasonNumber };
    // Check both ranked and unranked items (shared identity match); use
    // displayRanking (which could be the recipient ranking) or fall back to
    // the original ranking
    const rankingToCheck = displayRanking || ranking;
    const itemMetadata =
      findListItemMetadata(rankingToCheck?.items ?? [], identity) ??
      findListItemMetadata(rankingToCheck?.unrankedItems ?? [], identity);
    await membership.addIdentityToLibrary(identity, itemMetadata);
  };

  if (!ranking) {
    // Show a spinner while rankings are still loading, or while a matching
    // cached ranking exists but has not yet been synced into local state.
    // Only fall through to "not found" once loading has completed.
    if (!rankingsLoaded || cachedRanking) {
      return (
        <PageWrapper>
          <div className="ranking-detail">
            <Spinner centered size="large" text="Loading ranking..." />
          </div>
        </PageWrapper>
      );
    }
    return (
      <PageWrapper>
        <div className="ranking-detail">
          <div className="ranking-detail__not-found">
            <h2>Ranking not found</h2>
            <p>
              The ranking you're looking for doesn't exist or you don't have
              access to it.
            </p>
            <Button to={ROUTES.RANKINGS} variant="secondary">
              <i className="fas fa-arrow-left" aria-hidden="true" />
              <span>Back to Rankings</span>
            </Button>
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
          onDelete={isOwned ? handleDeleteClick : undefined}
          onShare={isOwned ? handleShare : undefined}
          onRemoveShared={isShared ? handleRemoveShared : undefined}
          onExport={() => setIsExportOpen(true)}
          isShared={isShared}
          sharedBy={sharedBy}
          shareCount={shareCount}
        />

        {ranking.listId && !isShared && (
          <div className="ranking-detail__cross-link">
            <SegmentedControl
              items={[
                {
                  id: "collection",
                  label: "Collection",
                  to: `/collections/${ranking.listId}`,
                  icon: "fas fa-list",
                },
                {
                  id: "ranking",
                  label: "Ranking",
                  to: `/rankings/${ranking.id}`,
                  icon: "fas fa-ranking-star",
                },
              ]}
              activeId="ranking"
              ariaLabel="Collection and ranking views"
            />
          </div>
        )}

        <div className={`ranking-detail__content ${showRecipientRankings || isShared ? "ranking-detail__content--side-by-side" : ""}`}>
          <div className="ranking-detail__left-panel">
            {isShared || (isOwned && shareCount > 0) ? (
              <div className="ranking-detail__panel-header">
                <h2 className="ranking-detail__panel-title">My Ranking</h2>
                {isOwned && shareCount > 0 && (
                  <button
                    type="button"
                    className="ranking-detail__panel-toggle"
                    onClick={() =>
                      setIsRecipientRankingsExpanded((expanded) => !expanded)
                    }
                    aria-expanded={isRecipientRankingsExpanded}
                    aria-label={
                      isRecipientRankingsExpanded
                        ? "Close recipients' rankings"
                        : "Open recipients' rankings"
                    }
                  >
                    {/* Horizontal chevrons, not chevron-down: the vertical
                        chevron is the app's dropdown cue; left/right reads as
                        a drawer handle — pull out when closed, push back when
                        open (030). */}
                    <i
                      className={`fas ${
                        isRecipientRankingsExpanded
                          ? "fa-chevron-right"
                          : "fa-chevron-left"
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {isRecipientRankingsExpanded
                        ? "Close recipients' rankings"
                        : "Open recipients' rankings"}
                    </span>
                    <span className="ranking-detail__panel-toggle-badge">
                      {shareCount > UI_CONSTANTS.BADGE_MAX_COUNT
                        ? `${UI_CONSTANTS.BADGE_MAX_COUNT}+`
                        : shareCount}
                    </span>
                  </button>
                )}
              </div>
            ) : null}
            <div className="ranking-detail__panel-content">
              {isLoadingRecipientRanking ? (
                <div className="ranking-detail__loading">
                  <p>Loading your ranking...</p>
                </div>
              ) : (
                <>
                  <RankedSection
                    rankingItems={rankingItems}
                    items={items}
                    ranking={displayRanking}
                    draggedItemId={draggedItemId}
                    dragOverIndex={dragOverIndex}
                    isDraggedFromUnranked={isDraggedFromUnranked}
                    isDragging={isDragging}
                    isShared={false}
                    libraryItemsMap={libraryItemsMap}
                    onDragStart={handleDragStart}
                    onDragOver={handleRankedItemDragOver}
                    onDragLeave={handleRankedItemDragLeave}
                    onDrop={handleDrop}
                    onDragEnd={handleDragEnd}
                    onRankedSectionDragOver={handleRankedSectionDragOver}
                    onRankedSectionDrop={handleRankedSectionDrop}
                    onRankedSectionDragLeave={handleRankedSectionDragLeave}
                    onDelete={isOwned ? (itemId) => handleRemoveItemClick(itemId, true) : undefined}
                    onAddToLibrary={handleAddToLibrary}
                    onMoveItem={handleMoveRankedItem}
                  />

                  <UnrankedSection
                    unrankedItems={unrankedItems}
                    isDragging={isDragging}
                    isDraggedFromUnranked={isDraggedFromUnranked}
                    isShared={false}
                    libraryItemsMap={libraryItemsMap}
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
                    onDelete={isOwned ? (itemId) => handleRemoveItemClick(itemId, false) : undefined}
                    onAddToLibrary={handleAddToLibrary}
                    unrankedDropZoneRef={unrankedDropZoneRef}
                  />
                </>
              )}
            </div>
          </div>

          {(showRecipientRankings || isShared) && (
            <div className="ranking-detail__right-panel">
              {isOwned ? (
                <RecipientRankingsTabs
                  recipientRankings={recipientRankings}
                  items={items}
                  libraryItemsMap={libraryItemsMap}
                  onAddToLibrary={handleAddToLibrary}
                />
              ) : (
                ranking && sharedBy && (
                  <ReadOnlyRankingView
                    ranking={ranking}
                    items={items}
                    libraryItemsMap={libraryItemsMap}
                    onAddToLibrary={handleAddToLibrary}
                    senderName={sharedBy.name || "Unknown User"}
                  />
                )
              )}
            </div>
          )}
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
          onClose={() => {
            setIsDeleteModalOpen(false);
            setSharedUsers([]);
          }}
          onDelete={handleDeleteRanking}
          isDeleting={isDeleting}
          sharedWith={sharedUsers}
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

        {/* CSV export (024): one row per ranked item, in ranking order,
            with a leading Rank column. Available on shared rankings too
            (read-only export). */}
        <ExportCsvModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          title="Export Ranking"
          columns={RANKING_EXPORT_COLUMNS}
          rows={exportRows}
          filename={buildExportFilename("ranking", ranking.name)}
          storageKey="space.export.columns.ranking"
        />
      </div>
    </PageWrapper>
  );
}
