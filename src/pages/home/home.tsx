import { useContext, useMemo, useState } from "react";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { Spinner } from "../../components/spinner/spinner";
import { DataContext } from "../../contexts/DataContext";
import { HomeSections, HomeStats } from "../../features/home";
import { useLibraryItems } from "../../features/library";
import { CreateListModal, DeleteListModal, useLists } from "../../features/lists";
import {
  CreateRankingModal,
  DeleteRankingModal,
  useRankings,
} from "../../features/rankings";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import { RadarrService } from "../../services/radarr";
import { SonarrService } from "../../services/sonarr";
import type { ItemStatus } from "../../state/item";
import type { List } from "../../state/list";
import type { RadarrMovie } from "../../state/radarr";
import type { Ranking } from "../../state/ranking";
import type { SonarrSeries } from "../../state/sonarr";
import { ErrorHandler } from "../../utils/errorHandler";
import "./home.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Home page component
 * Displays currently watching shows and recently added items
 */
export function Home() {
  const { items, loading, refreshItems } = useLibraryItems();
  const { lists, refreshLists } = useLists();
  const { rankings, refreshRankings } = useRankings();
  const toast = useToast();
  const {
    radarrMovies,
    sonarrSeries,
    refreshRadarrSonarr,
  } = useContext(DataContext);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editingCollection, setEditingCollection] = useState<List | null>(null);
  const [deleteCollectionId, setDeleteCollectionId] = useState<string | null>(null);
  const [isDeletingCollection, setIsDeletingCollection] = useState(false);
  const [editingRanking, setEditingRanking] = useState<Ranking | null>(null);
  const [deleteRankingId, setDeleteRankingId] = useState<string | null>(null);
  const [isDeletingRanking, setIsDeletingRanking] = useState(false);

  /**
   * Gets currently watching items (TV series only)
   */
  const currentlyWatching = useMemo(() => {
    return items
      .filter((item) => item.status === "watching" && item.mediaType === "tv")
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
   * Gets pinned collections
   */
  const pinnedCollections = useMemo(() => {
    return lists.filter((list) => list.pinned && !list.deleted);
  }, [lists]);

  /**
   * Gets pinned rankings
   */
  const pinnedRankings = useMemo(() => {
    return rankings.filter((ranking) => ranking.pinned && !ranking.deleted);
  }, [rankings]);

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
   * Handles delete button click - opens confirmation modal
   */
  const handleDeleteClick = (itemId: string) => {
    setDeleteItemId(itemId);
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
   * Gets the Radarr/Sonarr ID for the item being deleted
   */
  const getDeleteItemDownloaderId = (): number | null => {
    const item = getDeleteItem();
    if (!item) {
      return null;
    }
    if (item.mediaType === "movie") {
      const radarrMovie = radarrMovies.find(
        (movie: RadarrMovie) => movie.tmdbId === item.tmdbId
      );
      return radarrMovie?.id ?? null;
    } else {
      const sonarrSeriesItem = sonarrSeries.find(
        (series: SonarrSeries) => series.tmdbId === item.tmdbId
      );
      return sonarrSeriesItem?.id ?? null;
    }
  };

  /**
   * Checks if the item being deleted has downloaded files
   */
  const getDeleteItemHasFiles = (): boolean => {
    const item = getDeleteItem();
    if (!item) {
      return false;
    }
    if (item.mediaType === "movie") {
      const radarrMovie = radarrMovies.find(
        (movie: RadarrMovie) => movie.tmdbId === item.tmdbId
      );
      return (radarrMovie?.statistics.movieFileCount ?? 0) > 0;
    } else {
      const sonarrSeriesItem = sonarrSeries.find(
        (series: SonarrSeries) => series.tmdbId === item.tmdbId
      );
      return (sonarrSeriesItem?.statistics.episodeFileCount ?? 0) > 0;
    }
  };

  /**
   * Handles deleting files only
   */
  const handleDeleteFiles = async () => {
    if (!deleteItemId) {
      return;
    }

    const item = getDeleteItem();
    const downloaderId = getDeleteItemDownloaderId();
    if (!item || !downloaderId) {
      return;
    }

    try {
      setIsDeleting(true);
      if (item.mediaType === "movie") {
        await RadarrService.deleteMovie(downloaderId, true);
      } else {
        await SonarrService.deleteSeries(downloaderId, true);
      }
      await refreshRadarrSonarr();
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
  const handleDeleteBoth = async () => {
    if (!deleteItemId) {
      return;
    }

    const item = getDeleteItem();
    const downloaderId = getDeleteItemDownloaderId();

    try {
      setIsDeleting(true);
      // Delete files first if they exist
      if (item && downloaderId) {
        if (item.mediaType === "movie") {
          await RadarrService.deleteMovie(downloaderId, true);
        } else {
          await SonarrService.deleteSeries(downloaderId, true);
        }
        await refreshRadarrSonarr();
      }
      // Then delete from library
      await FirestoreService.deleteItem(deleteItemId);
      await refreshItems();
      setDeleteItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Item and Files");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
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

  if (loading) {
    return (
      <PageWrapper>
        <div className="home-loading">
          <Spinner size="large" text="Loading..." centered />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="home">
        <h1 className="home__title">Welcome Back</h1>
        <HomeStats items={items} />
        <HomeSections
          currentlyWatching={currentlyWatching}
          recentlyAdded={recentlyAdded}
          collections={lists}
          items={items}
          pinnedCollections={pinnedCollections}
          pinnedRankings={pinnedRankings}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteClick}
          onEditCollection={setEditingCollection}
          onDeleteCollection={setDeleteCollectionId}
          onTogglePinCollection={handleTogglePinCollection}
          onEditRanking={setEditingRanking}
          onDeleteRanking={setDeleteRankingId}
          onTogglePinRanking={handleTogglePinRanking}
        />
        <DeleteConfirmModal
          isOpen={deleteItemId !== null}
          itemTitle={getDeleteItemTitle()}
          hasDownloadedFiles={getDeleteItemHasFiles()}
          onClose={() => setDeleteItemId(null)}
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
      </div>
    </PageWrapper>
  );
}
