import { useContext, useMemo, useState } from "react";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { Spinner } from "../../components/spinner/spinner";
import { DataContext, type DataContextProps } from "../../contexts/DataContext";
import { HomeSections, HomeStats } from "../../features/home";
import { useLibraryItems } from "../../features/library";
import { useLists } from "../../features/lists";
import { FirestoreService } from "../../services/firestore";
import { RadarrService } from "../../services/radarr";
import { SonarrService } from "../../services/sonarr";
import type { ItemStatus } from "../../state/item";
import type { RadarrMovie } from "../../state/radarr";
import type { SonarrSeries } from "../../state/sonarr";
import "./home.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Home page component
 * Displays currently watching shows and recently added items
 */
export function Home() {
  const { items, loading, refreshItems } = useLibraryItems();
  const { lists } = useLists();
  const { radarrMovies, sonarrSeries, refreshRadarrSonarr } = useContext(
    DataContext
  ) as DataContextProps;
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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
   * Handles status change for an item
   */
  const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
    try {
      await FirestoreService.updateItem(itemId, { status: newStatus });
      await refreshItems();
    } catch (error) {
      console.error("Failed to update item status:", error);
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
      console.error("Failed to delete files:", error);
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
      console.error("Failed to delete item:", error);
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
      console.error("Failed to delete item and files:", error);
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
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteClick}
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
      </div>
    </PageWrapper>
  );
}
