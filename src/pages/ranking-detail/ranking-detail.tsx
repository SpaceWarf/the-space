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
import type { User } from "../../state/user";
import { ErrorHandler } from "../../utils/errorHandler";
import { RankedSection } from "./components/RankedSection";
import { SegmentedControl } from "../../components/segmented-control";
import { Spinner } from "../../components/spinner/spinner";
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
    shareRequests,
    allUsers,
    refreshRankings,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const toast = useToast();

  /**
   * Creates a map of (tmdbId, seasonNumber) to library item for quick lookup
   * Used to determine if items in shared rankings exist in the user's library
   * For TV shows, uses composite key of tmdbId and seasonNumber
   * For movies, uses just tmdbId
   */
  const libraryItemsMap = useMemo(() => {
    const map = new Map<string, Item>();
    items.forEach((item) => {
      // Create a composite key: for TV shows include seasonNumber, for movies just tmdbId
      const key =
        item.mediaType === "tv" && item.seasonNumber !== undefined
          ? `${item.tmdbId}-${item.seasonNumber}`
          : `${item.tmdbId}`;
      map.set(key, item);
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
  const [recipientRanking, setRecipientRanking] = useState<Ranking | null>(null);
  const [recipientRankings, setRecipientRankings] = useState<Array<{ ranking: Ranking; user: User }>>([]);
  const [isLoadingRecipientRanking, setIsLoadingRecipientRanking] = useState(false);
  const [sharedUsers, setSharedUsers] = useState<User[]>([]);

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
        const user = allUsers.find((u) => u.id === recipientRanking.userId);
        return {
          ranking: recipientRanking,
          user: user || { id: recipientRanking.userId, name: "Unknown User", code: "", createdAt: new Date(), updatedAt: new Date(), deleted: false } as User,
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

    // Create a map with composite keys for TV shows
    const itemMap = new Map<string, Item>();
    items.forEach((item) => {
      const key =
        item.mediaType === "tv" && item.seasonNumber !== undefined
          ? `${item.tmdbId}-${item.seasonNumber}`
          : `${item.tmdbId}`;
      itemMap.set(key, item);
    });

    return displayRanking.items.map((metadata) => {
      // Create lookup key matching the map key format
      const lookupKey =
        metadata.mediaType === "tv" && metadata.seasonNumber !== undefined
          ? `${metadata.tmdbId}-${metadata.seasonNumber}`
          : `${metadata.tmdbId}`;
      
      const item = itemMap.get(lookupKey);
      const itemId = item
        ? item.id
        : `ranking-item-${metadata.tmdbId}${metadata.seasonNumber !== undefined ? `-s${metadata.seasonNumber}` : ""}`;
      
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
   * Gets unranked items (items in the ranking but not yet ranked)
   * Sorted alphabetically by title
   */
  const unrankedItems = useMemo((): Item[] => {
    if (!displayRanking) {
      return [];
    }

    const unrankedMetadata = displayRanking.unrankedItems || [];
    
    // Create a map with composite keys for TV shows
    const itemMap = new Map<string, Item>();
    items.forEach((item) => {
      const key =
        item.mediaType === "tv" && item.seasonNumber !== undefined
          ? `${item.tmdbId}-${item.seasonNumber}`
          : `${item.tmdbId}`;
      itemMap.set(key, item);
    });

    const unranked = unrankedMetadata.map((metadata) => {
      // Create lookup key matching the map key format
      const lookupKey =
        metadata.mediaType === "tv" && metadata.seasonNumber !== undefined
          ? `${metadata.tmdbId}-${metadata.seasonNumber}`
          : `${metadata.tmdbId}`;
      
      const item = itemMap.get(lookupKey);
      // Use library item if available, otherwise create Item-like object from metadata
      return item || {
        id: `ranking-item-${metadata.tmdbId}${metadata.seasonNumber !== undefined ? `-s${metadata.seasonNumber}` : ""}`,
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
        plexId: null,
        radarrId: null,
        sonarrId: null,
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
      
      // Filter out the specific item (tmdbId + seasonNumber for TV shows)
      const filteredItems = displayRanking.items.filter((metadata) => {
        if (metadata.tmdbId !== item.tmdbId) {
          return true; // Keep items with different tmdbId
        }
        // Must also match mediaType
        if (metadata.mediaType !== item.mediaType) {
          return true; // Keep items with different mediaType
        }
        // For movies, tmdbId + mediaType match is sufficient to remove
        if (item.mediaType === "movie") {
          return false; // Remove this item
        }
        // For TV shows, must also match seasonNumber
        const metadataSeason = metadata.seasonNumber;
        const itemSeason = item.seasonNumber;
        
        // If one is undefined and the other isn't, they don't match (keep both)
        if (metadataSeason === undefined || itemSeason === undefined) {
          return true; // Keep this item
        }
        
        // Both have seasonNumber, compare them
        return metadataSeason !== itemSeason; // Keep if different season
      });
      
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
      
      // Filter out the specific item (tmdbId + seasonNumber for TV shows)
      const filteredUnrankedItems = (displayRanking.unrankedItems || []).filter((metadata) => {
        if (metadata.tmdbId !== item.tmdbId) {
          return true; // Keep items with different tmdbId
        }
        // Must also match mediaType
        if (metadata.mediaType !== item.mediaType) {
          return true; // Keep items with different mediaType
        }
        // For movies, tmdbId + mediaType match is sufficient to remove
        if (item.mediaType === "movie") {
          return false; // Remove this item
        }
        // For TV shows, must also match seasonNumber
        const metadataSeason = metadata.seasonNumber;
        const itemSeason = item.seasonNumber;
        
        // If one is undefined and the other isn't, they don't match (keep both)
        if (metadataSeason === undefined || itemSeason === undefined) {
          return true; // Keep this item
        }
        
        // Both have seasonNumber, compare them
        return metadataSeason !== itemSeason; // Keep if different season
      });
      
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
   * Handles opening delete modal - fetches share information
   */
  const handleDeleteClick = async () => {
    if (!ranking || !userData) {
      return;
    }
    try {
      // Fetch share requests for this ranking
      const shareRequests = await FirestoreService.getShareRequestsByRankingId(ranking.id);
      // Filter to only accepted/pending requests where current user is the sender
      const relevantRequests = shareRequests.filter(
        (req) => req.fromUserId === userData.id && (req.status === "accepted" || req.status === "pending")
      );
      // Get unique recipient user IDs
      const recipientIds = new Set(relevantRequests.map((req) => req.toUserId));
      // Get user objects
      const recipients = allUsers.filter((user) => recipientIds.has(user.id));
      setSharedUsers(recipients);
      setIsDeleteModalOpen(true);
    } catch (error) {
      ErrorHandler.handle(error, "Get Share Requests");
      // Still open modal even if fetching shares fails
      setSharedUsers([]);
      setIsDeleteModalOpen(true);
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
  const handleAddToLibrary = async (tmdbId: number, mediaType: "movie" | "tv", seasonNumber?: number) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Find the item metadata in the ranking (check both ranked and unranked items)
    // Use displayRanking (which could be recipient ranking) or fall back to original ranking
    const rankingToCheck = displayRanking || ranking;
    const itemMetadata = rankingToCheck?.items.find((item) => {
      if (item.tmdbId !== tmdbId) {
        return false;
      }
      if (mediaType === "movie") {
        return true;
      }
      return item.seasonNumber === seasonNumber;
    }) ||
      rankingToCheck?.unrankedItems?.find((item) => {
        if (item.tmdbId !== tmdbId) {
          return false;
        }
        if (mediaType === "movie") {
          return true;
        }
        return item.seasonNumber === seasonNumber;
      });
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
      ...(seasonNumber !== undefined && { seasonNumber }),
    };

    await FirestoreService.createItem(userData.id, itemData);
    await refreshItems();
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

        <div className={`ranking-detail__content ${(isOwned && shareCount > 0) || isShared ? "ranking-detail__content--side-by-side" : ""}`}>
          <div className="ranking-detail__left-panel">
            {isShared || (isOwned && shareCount > 0) ? (
              <div className="ranking-detail__panel-header">
                <h2 className="ranking-detail__panel-title">My Ranking</h2>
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

          {((isOwned && shareCount > 0) || isShared) && (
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
      </div>
    </PageWrapper>
  );
}
