import { useState } from "react";
import { FirestoreService } from "../services/firestore";
import { SeerrService } from "../services/seerr";
import { canDeleteSeerrMedia } from "../utils/downloadStatus";
import type { Item } from "../state/item";
import type { SeerrMedia } from "../state/seerr";
import type { GetMediaDataResponse } from "../services/functions";

/**
 * Result interface returned by useDeleteItem hook
 */
export interface DeleteItemResult {
  /** ID of the item currently being deleted, or null */
  deleteItemId: string | null;
  /** Number of libraries that have locked this item */
  deleteLockCount: number;
  /** Whether the item is admin-locked from deletion */
  isAdminLocked: boolean;
  /** Whether a delete operation is in progress */
  isDeleting: boolean;
  /** Gets the item being deleted from the items array */
  getDeleteItem: () => Item | null;
  /** Gets the Seerr media ID for the item being deleted */
  getDeleteItemSeerrId: () => number | null;
  /** Checks if the item being deleted has files in Seerr */
  getDeleteItemHasFiles: () => boolean;
  /** Gets the title of the item being deleted */
  getDeleteItemTitle: () => string;
  /** Opens the delete confirmation modal */
  handleDeleteClick: (itemId: string) => Promise<void>;
  /** Deletes only the downloaded files (not the library entry) */
  handleDeleteFiles: () => Promise<void>;
  /** Deletes only the library entry (not the downloaded files) */
  handleDeleteFromLibrary: () => Promise<void>;
  /** Deletes both files and the library entry */
  handleDeleteBoth: () => Promise<void>;
  /** Closes the delete confirmation modal */
  handleClose: () => void;
}

/**
 * Options for the useDeleteItem hook
 */
export interface DeleteItemOptions {
  /** User's library items */
  items: Item[];
  /** Seerr media data */
  seerrMedia: SeerrMedia[];
  /** Seerr error state */
  seerrError: string | null;
  /** Refresh the user's items */
  refreshItems: () => Promise<void>;
  /** Refresh the Seerr media data */
  refreshMedia: () => Promise<GetMediaDataResponse | null>;
  /** Show a toast notification */
  toast: (message: string, type?: "success" | "error" | "warning" | "info", duration?: number) => void;
  /** Default title fallback when the item has no title */
  titleFallback?: string;
}

/**
 * Hook that encapsulates the delete decision tree for library items.
 *
 * Manages:
 * - Opening the delete confirmation modal (with lock count fetch)
 * - Three deletion paths: files only, library only, or both
 * - Seerr ID resolution to determine which paths are available
 * - Helper methods for modal rendering
 */
export function useDeleteItem({
  items,
  seerrMedia,
  seerrError,
  refreshItems,
  refreshMedia,
  toast,
  titleFallback = "Unknown",
}: DeleteItemOptions): DeleteItemResult {
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [deleteLockCount, setDeleteLockCount] = useState<number>(0);
  const [isAdminLocked, setIsAdminLocked] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState(false);

  /**
   * Opens the delete confirmation modal and fetches the delete lock status.
   */
  const handleDeleteClick = async (itemId: string) => {
    setDeleteItemId(itemId);
    const item = items.find((i) => i.id === itemId);
    if (item) {
      try {
        const lock = await FirestoreService.getDeleteLock(item.tmdbId);
        setDeleteLockCount(lock?.count ?? 0);
        setIsAdminLocked(lock?.adminLocked ?? false);
      } catch {
        setDeleteLockCount(0);
        setIsAdminLocked(false);
      }
    }
  };

  /**
   * Gets the item being deleted from the items array.
   */
  const getDeleteItem = () => {
    if (!deleteItemId) {
      return null;
    }
    return items.find((item) => item.id === deleteItemId) ?? null;
  };

  /**
   * Gets the Seerr media ID for the item being deleted.
   * Returns null if the item is not in Seerr or cannot be deleted from Seerr.
   */
  const getDeleteItemSeerrId = (): number | null => {
    const item = getDeleteItem();
    if (!item) {
      return null;
    }
    const media = seerrMedia.find(
      (media): boolean =>
        media.tmdbId === item.tmdbId && media.mediaType === item.mediaType
    );
    return canDeleteSeerrMedia(media, seerrError)
      ? (media?.id ?? null)
      : null;
  };

  /**
   * Checks if the item being deleted is in Seerr (has downloadable files).
   * Returns true even if the item is currently downloading.
   */
  const getDeleteItemHasFiles = (): boolean => {
    return getDeleteItemSeerrId() !== null;
  };

  /**
   * Gets the title of the item being deleted.
   */
  const getDeleteItemTitle = (): string => {
    const item = getDeleteItem();
    return item?.title ?? titleFallback;
  };

  /**
   * Seasons to delete for a TV season item; undefined for movies and
   * show-level TV items (which delete every season, as before).
   */
  const seasonsForItem = (item: Item): number[] | undefined =>
    item.mediaType === "tv" && item.seasonNumber !== undefined
      ? [item.seasonNumber]
      : undefined;

  /**
   * Deletes only the downloaded files, keeping the library entry.
   */
  const handleDeleteFiles = async () => {
    const item = getDeleteItem();
    const seerrId = getDeleteItemSeerrId();
    if (!item || !seerrId) {
      return;
    }

    try {
      setIsDeleting(true);
      const result = await SeerrService.deleteMedia({
        mediaType: item.mediaType,
        tmdbId: item.tmdbId,
        purpose: "library",
        libraryItemId: item.id,
        removeLibraryItem: false,
        seasons: seasonsForItem(item),
      });
      if (result.error) {
        await refreshMedia();
        throw new Error(result.error);
      }
      await refreshMedia();
      await refreshItems();
      setDeleteItemId(null);
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Failed to delete files",
        "error"
      );
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Deletes the item from the library only, keeping downloaded files.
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
      toast(
        error instanceof Error ? error.message : "Failed to delete item",
        "error"
      );
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Deletes both the downloaded files and the library entry.
   */
  const handleDeleteBoth = async (): Promise<void> => {
    const item = getDeleteItem();
    if (!item) return;

    try {
      setIsDeleting(true);
      const result = await SeerrService.deleteMedia({
        mediaType: item.mediaType,
        tmdbId: item.tmdbId,
        purpose: "library",
        libraryItemId: item.id,
        removeLibraryItem: true,
        seasons: seasonsForItem(item),
      });
      await refreshMedia();
      await refreshItems();
      if (result.error) throw new Error(result.error);
      setDeleteItemId(null);
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Failed to delete item",
        "error"
      );
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  /**
   * Closes the delete confirmation modal and resets state.
   */
  const handleClose = () => {
    setDeleteItemId(null);
    setDeleteLockCount(0);
    setIsAdminLocked(false);
  };

  return {
    deleteItemId,
    deleteLockCount,
    isAdminLocked,
    isDeleting,
    getDeleteItem,
    getDeleteItemSeerrId,
    getDeleteItemHasFiles,
    getDeleteItemTitle,
    handleDeleteClick,
    handleDeleteFiles,
    handleDeleteFromLibrary,
    handleDeleteBoth,
    handleClose,
  };
}
