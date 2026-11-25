import { useContext, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { DataContext } from "../../contexts/DataContext";
import { HomeSections, HomeStats } from "../../features/home";
import { useLibraryItems } from "../../features/library";
import { CreateListModal, DeleteListModal, ShareListModal, useLists } from "../../features/lists";
import {
  CreateRankingModal,
  DeleteRankingModal,
  ShareRankingModal,
  useRankings,
} from "../../features/rankings";
import { useSharedEntities, useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { SeerrService } from "../../services/seerr";
import { canDeleteSeerrMedia } from "../../utils/downloadStatus";
import { ITEM_STATUS } from "../../constants";
import { ROUTES } from "../../constants";
import type { ItemStatus } from "../../state/item";
import { extractListItemMetadata, type List } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import { ErrorHandler } from "../../utils/errorHandler";
import "./home.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Home page component
 * Displays currently watching shows and recently added items
 */
export function Home() {
  const navigate = useNavigate();
  const { items, refreshItems } = useLibraryItems();
  const { lists, refreshLists } = useLists();
  const { rankings, refreshRankings } = useRankings();
  const toast = useToast();
  const {
    userData,
    seerrMedia,
    seerrError,
    shareRequests,
    allUsers,
    refreshMedia,
  } = useContext(DataContext);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteLockCount, setDeleteLockCount] = useState<number>(0);
  const [isAdminLocked, setIsAdminLocked] = useState<boolean>(false);
  const [editingCollection, setEditingCollection] = useState<List | null>(null);
  const [deleteCollectionId, setDeleteCollectionId] = useState<string | null>(null);
  const [isDeletingCollection, setIsDeletingCollection] = useState(false);
  const [editingRanking, setEditingRanking] = useState<Ranking | null>(null);
  const [deleteRankingId, setDeleteRankingId] = useState<string | null>(null);
  const [isDeletingRanking, setIsDeletingRanking] = useState(false);
  const [sharingList, setSharingList] = useState<List | null>(null);
  const [sharingRanking, setSharingRanking] = useState<Ranking | null>(null);

  // Ranking share info (mirrors the collection sharing wiring so pinned ranking
  // cards expose the same actions as the rankings listing page).
  const {
    acceptedShareRequests: acceptedRankingShareRequests,
    sharedMap: sharedRankingMap,
    shareCountMap: rankingShareCountMap,
  } = useSharedEntities("ranking");

  /**
   * Gets currently watching items (TV series only, sorted by updatedAt)
   */
  const currentlyWatching = useMemo(() => {
    return [...items]
      .filter((item) => item.status === "watching" && item.mediaType === "tv")
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, 10); // Limit to 10 items
  }, [items]);

  /**
   * Gets recently added items (added in the last week, sorted by creation date, most recent first)
   */
  const recentlyAdded = useMemo(() => {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    return [...items]
      .filter((item) => item.createdAt.getTime() >= oneWeekAgo.getTime())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }, [items]);

  /**
   * Gets accepted share requests where user is recipient
   */
  const acceptedShareRequests = useMemo(() => {
    if (!userData) {
      return [];
    }
    return shareRequests.filter(
      (req) =>
        req.status === "accepted" &&
        req.toUserId === userData.id &&
        req.listId &&
        !req.deleted
    );
  }, [shareRequests, userData]);

  /**
   * Creates a map of listId to share request info (for shared lists)
   */
  const sharedListMap = useMemo(() => {
    const map = new Map<
      string,
      { shareRequestId: string; sharedBy: string }
    >();
    acceptedShareRequests.forEach((req) => {
      if (req.listId) {
        map.set(req.listId, {
          shareRequestId: req.id,
          sharedBy: req.fromUserId,
        });
      }
    });
    return map;
  }, [acceptedShareRequests]);

  /**
   * Creates a map of listId to share count (for owned lists)
   * Counts both accepted and pending share requests
   */
  const shareCountMap = useMemo(() => {
    if (!userData) {
      return new Map<string, number>();
    }
    const map = new Map<string, number>();
    shareRequests
      .filter(
        (req) =>
          (req.status === "accepted" || req.status === "pending") &&
          req.fromUserId === userData.id &&
          req.listId &&
          !req.deleted
      )
      .forEach((req) => {
        if (req.listId) {
          const current = map.get(req.listId) || 0;
          map.set(req.listId, current + 1);
        }
      });
    return map;
  }, [shareRequests, userData]);

  /**
   * Gets all lists with share information
   */
  const listsWithShareInfo = useMemo(() => {
    if (!userData) {
      return lists;
    }
    return lists.map((list) => {
      const sharedInfo = sharedListMap.get(list.id);
      const isShared = sharedInfo !== undefined;
      const sharedBy = isShared
        ? allUsers.find((u) => u.id === sharedInfo.sharedBy) || null
        : null;
      const shareCount = shareCountMap.get(list.id) || 0;

      return { ...list, isShared, sharedBy, shareCount };
    });
  }, [lists, userData, sharedListMap, shareCountMap, allUsers]);

  /**
   * Gets pinned collections with share information
   */
  const pinnedCollections = useMemo(() => {
    return listsWithShareInfo.filter((list) => list.pinned && !list.deleted);
  }, [listsWithShareInfo]);

  /**
   * Gets all rankings with share information.
   */
  const rankingsWithShareInfo = useMemo(() => {
    if (!userData) {
      return rankings;
    }
    return rankings.map((ranking) => {
      const sharedInfo = sharedRankingMap.get(ranking.id);
      const isShared = sharedInfo !== undefined;
      const sharedBy = isShared
        ? allUsers.find((u) => u.id === sharedInfo.sharedBy) || null
        : null;
      const shareCount = rankingShareCountMap.get(ranking.id) || 0;
      return { ...ranking, isShared, sharedBy, shareCount };
    });
  }, [rankings, userData, sharedRankingMap, rankingShareCountMap, allUsers]);

  /**
   * Gets pinned rankings with share information.
   */
  const pinnedRankings = useMemo(() => {
    return rankingsWithShareInfo.filter(
      (ranking) => ranking.pinned && !ranking.deleted
    );
  }, [rankingsWithShareInfo]);


  /**
   * Handles status change for an item
   */
  const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
    try {
      await FirestoreService.updateItem(itemId, { status: newStatus });
      await refreshItems();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Update Item Status");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles adding a library item to a collection (mirrors the Library page so
   * home posters offer the same "Add to list" action).
   */
  const handleAddToList = async (listId: string, itemId: string) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    const item = items.find((i) => i.id === itemId);
    if (!item) {
      throw new Error("Item not found in library");
    }

    // Fetch the latest list to check current membership.
    const currentList = await FirestoreService.getList(listId);
    if (!currentList) {
      throw new Error("List not found");
    }

    const isAlreadyInList = currentList.items.some((listItem) => {
      if (listItem.tmdbId !== item.tmdbId) {
        return false;
      }
      if (item.mediaType === "movie") {
        return true;
      }
      const listItemSeason = listItem.seasonNumber;
      const itemSeason = item.seasonNumber;
      if (listItemSeason === undefined && itemSeason === undefined) {
        return true;
      }
      if (listItemSeason === undefined || itemSeason === undefined) {
        return false;
      }
      return listItemSeason === itemSeason;
    });

    if (isAlreadyInList) {
      throw new Error("This item is already in the collection");
    }

    const itemMetadata = extractListItemMetadata(item);
    await FirestoreService.updateList(listId, {
      items: [...currentList.items, itemMetadata],
    });

    // Keep any linked rankings in sync.
    await FirestoreService.syncCollectionToRankings(listId, itemMetadata);

    await refreshLists();
  };

  /**
   * Handles delete button click - opens confirmation modal
   */
  const handleDeleteClick = async (itemId: string) => {
    setDeleteItemId(itemId);
    // Fetch delete lock count
    const item = items.find((i) => i.id === itemId);
    if (item) {
      try {
        const lock = await FirestoreService.getDeleteLock(item.tmdbId);
        setDeleteLockCount(lock?.count ?? 0);
        setIsAdminLocked(lock?.adminLocked ?? false);
      } catch (error) {
        ErrorHandler.handle(error, "Get Delete Lock");
        setDeleteLockCount(0);
        setIsAdminLocked(false);
      }
    }
  };

  /**
   * Gets the item being deleted
   */
  const getDeleteItem = () => {
    if (!deleteItemId) {
      return null;
    }
    return items.find((item) => item.id === deleteItemId) ?? null;
  };

  /**
   * Gets the Seerr ID for the item being deleted
   */
  const getDeleteItemSeerrId = (): number | null => {
    const item = getDeleteItem();
    if (!item) {
      return null;
    }
    const media = seerrMedia.find((media): boolean => media.tmdbId === item.tmdbId && media.mediaType === item.mediaType);
    return canDeleteSeerrMedia(media, seerrError) ? media?.id ?? null : null;
  };

  /**
   * Checks if the item being deleted is in the downloader (Seerr)
   * Returns true if the item is in the downloader, even if it's still downloading
   */
  const getDeleteItemHasFiles = (): boolean => {
    const item = getDeleteItem();
    if (!item) {
      return false;
    }
    // Check if item is in Seerr (has a seerrId)
    // This allows deletion even when item is currently downloading
    const seerrId = getDeleteItemSeerrId();
    return seerrId !== null;
  };

  /**
   * Handles deleting files only
   */
  const handleDeleteFiles = async () => {
    if (!deleteItemId) {
      return;
    }

    const item = getDeleteItem();
    const seerrId = getDeleteItemSeerrId();
    if (!item || !seerrId) {
      return;
    }

    try {
      setIsDeleting(true);
      const result = await SeerrService.deleteMedia({ mediaType: item.mediaType, tmdbId: item.tmdbId, purpose: "library", libraryItemId: item.id, removeLibraryItem: false });
      if (result.error) { await refreshMedia(); throw new Error(result.error); }
      await refreshMedia();
      await refreshItems();
      setDeleteItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Files");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles deleting from library only
   */
  const handleDeleteFromLibrary = async () => {
    if (!deleteItemId) {
      return;
    }

    try {
      setIsDeleting(true);
      await FirestoreService.deleteItem(deleteItemId);
      await refreshItems();
      setDeleteItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Item");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Handles deleting both files and library item
   */
  const handleDeleteBoth = async (): Promise<void> => {
    const item = getDeleteItem();
    if (!item) return;
    try {
      setIsDeleting(true);
      const result = await SeerrService.deleteMedia({ mediaType: item.mediaType, tmdbId: item.tmdbId, purpose: "library", libraryItemId: item.id, removeLibraryItem: true });
      await refreshMedia();
      await refreshItems();
      if (result.error) throw new Error(result.error);
      setDeleteItemId(null);
    } catch (error) {
      toast(ErrorHandler.getUserMessage(error), "error");
      throw error;
    } finally { setIsDeleting(false); }
  };

  /**
   * Gets the title of the item being deleted
   */
  const getDeleteItemTitle = (): string => {
    const item = getDeleteItem();
    return item?.title ?? "Unknown";
  };

  /**
   * Handles editing a collection name
   */
  const handleEditCollection = async (name: string) => {
    if (!editingCollection) {
      return;
    }
    await FirestoreService.updateList(editingCollection.id, { name });
    await refreshLists();
    setEditingCollection(null);
  };

  /**
   * Handles deleting a collection
   */
  const handleDeleteCollection = async () => {
    if (!deleteCollectionId) {
      return;
    }
    try {
      setIsDeletingCollection(true);
      await FirestoreService.deleteList(deleteCollectionId);
      await refreshLists();
      setDeleteCollectionId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Collection");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeletingCollection(false);
    }
  };

  /**
   * Handles toggling pin status of a collection
   */
  const handleTogglePinCollection = async (listId: string, pinned: boolean) => {
    try {
      await FirestoreService.updateList(listId, { pinned });
      await refreshLists();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Toggle Collection Pin");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles editing a ranking name
   */
  const handleEditRanking = async (name: string) => {
    if (!editingRanking) {
      return;
    }
    await FirestoreService.updateRanking(editingRanking.id, { name });
    await refreshRankings();
    setEditingRanking(null);
  };

  /**
   * Handles deleting a ranking
   */
  const handleDeleteRanking = async () => {
    if (!deleteRankingId) {
      return;
    }
    try {
      setIsDeletingRanking(true);
      await FirestoreService.deleteRanking(deleteRankingId);
      await refreshRankings();
      setDeleteRankingId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Ranking");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeletingRanking(false);
    }
  };

  /**
   * Handles toggling pin status of a ranking
   */
  const handleTogglePinRanking = async (rankingId: string, pinned: boolean) => {
    try {
      await FirestoreService.updateRanking(rankingId, { pinned });
      await refreshRankings();
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Toggle Ranking Pin");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles sharing a list
   */
  const handleShare = (list: List) => {
    setSharingList(list);
  };

  /**
   * Handles closing the share modal
   */
  const handleShareClose = async () => {
    setSharingList(null);
    await refreshLists();
  };

  /**
   * Handles removing a shared list
   */
  const handleRemoveShared = async (listId: string) => {
    if (!userData) {
      return;
    }

    const sharedInfo = sharedListMap.get(listId);
    if (!sharedInfo) {
      return;
    }

    try {
      const list = lists.find((l) => l.id === listId);
      if (!list) {
        return;
      }

      // Find the share request
      const shareRequest = acceptedShareRequests.find(
        (req) => req.listId === listId && req.toUserId === userData.id
      );

      if (shareRequest) {
        await FirestoreService.unshareCollection(
          listId,
          undefined,
          shareRequest.fromUserId,
          userData.id
        );
        await refreshLists();
        toast("Collection removed from your collections", "success");
      }
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Remove Shared Collection");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles sharing a ranking
   */
  const handleShareRanking = (ranking: Ranking) => {
    setSharingRanking(ranking);
  };

  /**
   * Handles closing the ranking share modal
   */
  const handleShareRankingClose = async () => {
    setSharingRanking(null);
    await refreshRankings();
  };

  /**
   * Handles removing a shared ranking
   */
  const handleRemoveSharedRanking = async (rankingId: string) => {
    if (!userData) {
      return;
    }

    const sharedInfo = sharedRankingMap.get(rankingId);
    if (!sharedInfo) {
      return;
    }

    try {
      const shareRequest = acceptedRankingShareRequests.find(
        (req) => req.rankingId === rankingId && req.toUserId === userData.id
      );

      if (shareRequest) {
        await FirestoreService.unshareCollection(
          undefined,
          rankingId,
          shareRequest.fromUserId,
          userData.id
        );
        await refreshRankings();
        toast("Ranking removed from your rankings", "success");
      }
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Remove Shared Ranking");
      toast(errorMessage, "error");
    }
  };

  /**
   * Navigate to the library with "watching" filter (Currently Watching → View All).
   */
  const handleNavigateWatching = () => {
    navigate(`${ROUTES.LIBRARY}?status=${ITEM_STATUS.WATCHING}`);
  };

  /**
   * Navigate to the library (Recently Added → View All).
   */
  const handleNavigateRecentlyAdded = () => {
    navigate(ROUTES.LIBRARY);
  };

  return (
    <PageWrapper>
      <div className="home">
        <h1 className="home__title">Welcome Back</h1>
        <HomeStats items={items} />
        <HomeSections
          currentlyWatching={currentlyWatching}
          recentlyAdded={recentlyAdded}
          collections={listsWithShareInfo}
          items={items}
          pinnedCollections={pinnedCollections}
          pinnedRankings={pinnedRankings}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteClick}
          lists={lists}
          onAddToList={handleAddToList}
          onEditCollection={setEditingCollection}
          onDeleteCollection={setDeleteCollectionId}
          onTogglePinCollection={handleTogglePinCollection}
          onShareCollection={handleShare}
          onRemoveSharedCollection={handleRemoveShared}
          onEditRanking={setEditingRanking}
          onDeleteRanking={setDeleteRankingId}
          onTogglePinRanking={handleTogglePinRanking}
          onShareRanking={handleShareRanking}
          onRemoveSharedRanking={handleRemoveSharedRanking}
          onNavigateWatching={handleNavigateWatching}
          onNavigateRecentlyAdded={handleNavigateRecentlyAdded}
        />
        <DeleteConfirmModal
          isOpen={deleteItemId !== null}
          itemTitle={getDeleteItemTitle()}
          hasDownloadedFiles={getDeleteItemHasFiles()}
          deleteLockCount={deleteLockCount}
          isAdminLocked={isAdminLocked}
          itemStatus={getDeleteItem()?.status}
          itemTmdbId={getDeleteItem()?.tmdbId}
          userItems={items}
          itemMediaType={getDeleteItem()?.mediaType}
          onClose={() => {
            setDeleteItemId(null);
            setDeleteLockCount(0);
            setIsAdminLocked(false);
          }}
          onDeleteFiles={handleDeleteFiles}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onDeleteBoth={handleDeleteBoth}
          isDeleting={isDeleting}
        />

        <CreateListModal
          isOpen={editingCollection !== null}
          onClose={() => setEditingCollection(null)}
          onCreate={handleEditCollection}
          initialName={editingCollection?.name || ""}
          isEditing={true}
        />

        <DeleteListModal
          isOpen={deleteCollectionId !== null}
          listName={
            lists.find((list) => list.id === deleteCollectionId)?.name ||
            "this collection"
          }
          onClose={() => setDeleteCollectionId(null)}
          onDelete={handleDeleteCollection}
          isDeleting={isDeletingCollection}
        />

        <CreateRankingModal
          isOpen={editingRanking !== null}
          onClose={() => setEditingRanking(null)}
          onCreate={handleEditRanking}
          initialName={editingRanking?.name || ""}
          isEditing={true}
        />

        <DeleteRankingModal
          isOpen={deleteRankingId !== null}
          rankingName={
            rankings.find((ranking) => ranking.id === deleteRankingId)?.name ||
            "this ranking"
          }
          onClose={() => setDeleteRankingId(null)}
          onDelete={handleDeleteRanking}
          isDeleting={isDeletingRanking}
        />

        {sharingList && (
          <ShareListModal
            isOpen={sharingList !== null}
            onClose={handleShareClose}
            list={sharingList}
            onShare={handleShareClose}
          />
        )}

        {sharingRanking && (
          <ShareRankingModal
            isOpen={sharingRanking !== null}
            onClose={handleShareRankingClose}
            ranking={sharingRanking}
          />
        )}
      </div>
    </PageWrapper>
  );
}
