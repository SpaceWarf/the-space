import { useContext, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Spinner } from "../components/spinner/spinner";
import { AuthContext } from "../contexts/AuthContext";
import {
  AddItemModal,
  DeleteConfirmModal,
  Filters,
  LibraryHeader,
  LibrarySections,
  useLibraryFilters,
  useLibraryGroups,
  useLibraryItems,
  type LengthInterval,
  type MediaTypeFilter,
  type SortOption,
} from "../features/library";
import { FirestoreService } from "../services/firestore";
import type { ItemStatus } from "../state/item";
import type { TmdbEnrichedItem } from "../state/tmdb";
import "./library.scss";
import { PageWrapper } from "./page-wrapper";

/**
 * Library page component
 * Displays user's library with filtering, sorting, and item management
 */
export function Library() {
  const { user } = useContext(AuthContext);
  const { items, loading, refreshItems } = useLibraryItems();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchParams] = useSearchParams();

  // Filter and sort state - initialize from URL params
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("search") || ""
  );
  const [sortOption, setSortOption] = useState<SortOption>(
    (searchParams.get("sort") as SortOption) || "added_date_desc"
  );
  const [mediaTypeFilter, setMediaTypeFilter] = useState<MediaTypeFilter>(
    (searchParams.get("mediaType") as MediaTypeFilter) || "all"
  );
  const [lengthIntervals, setLengthIntervals] = useState<LengthInterval[]>(
    () => {
      const lengthParam = searchParams.get("length");
      if (lengthParam) {
        return lengthParam
          .split(",")
          .filter((v): v is LengthInterval =>
            ["less_than_90", "90_120", "more_than_120"].includes(v)
          );
      }
      return [];
    }
  );

  // Status filter from URL (for section collapsing, not actual filtering)
  const statusFilterFromUrl = searchParams.get("status") as ItemStatus | null;

  /**
   * Updates URL params when filters change
   */
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchQuery) params.set("search", searchQuery);
    if (sortOption !== "added_date_desc") params.set("sort", sortOption);
    if (mediaTypeFilter !== "all") params.set("mediaType", mediaTypeFilter);
    if (statusFilterFromUrl) params.set("status", statusFilterFromUrl);
    if (lengthIntervals.length > 0)
      params.set("length", lengthIntervals.join(","));

    const newUrl = params.toString()
      ? `${window.location.pathname}?${params.toString()}`
      : window.location.pathname;
    window.history.replaceState({}, "", newUrl);
  }, [
    searchQuery,
    sortOption,
    mediaTypeFilter,
    statusFilterFromUrl,
    lengthIntervals,
  ]);

  // Filter and sort items
  const filteredAndSortedItems = useLibraryFilters(
    items,
    searchQuery,
    sortOption,
    mediaTypeFilter,
    lengthIntervals
  );

  // Group items by status
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);

  /**
   * Handles adding a new item
   */
  const handleAddItem = async (enrichedItem: TmdbEnrichedItem) => {
    if (!user) {
      throw new Error("User not authenticated");
    }

    // Create item data
    const itemData = {
      ...enrichedItem,
      status: "to_watch" as const,
    };

    await FirestoreService.createItem(user.uid, itemData);
    await refreshItems();
  };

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
   * Handles confirmed deletion
   */
  const handleDeleteConfirm = async () => {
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
   * Gets the title of the item being deleted
   */
  const getDeleteItemTitle = (): string => {
    if (!deleteItemId) {
      return "";
    }
    const item = items.find((i) => i.id === deleteItemId);
    return item?.title || "this item";
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="library-loading">
          <Spinner size="large" text="Loading library..." centered />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="library">
        <LibraryHeader onAddItem={() => setIsAddModalOpen(true)} />

        <Filters
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortOption={sortOption}
          onSortChange={setSortOption}
          mediaTypeFilter={mediaTypeFilter}
          onMediaTypeChange={setMediaTypeFilter}
          lengthIntervals={lengthIntervals}
          onLengthIntervalsChange={setLengthIntervals}
        />

        <LibrarySections
          itemsByStatus={itemsByStatus}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteClick}
          expandedStatus={statusFilterFromUrl}
        />

        <AddItemModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onAddItem={handleAddItem}
          existingItems={items}
        />

        <DeleteConfirmModal
          isOpen={deleteItemId !== null}
          itemTitle={getDeleteItemTitle()}
          onClose={() => setDeleteItemId(null)}
          onConfirm={handleDeleteConfirm}
          isDeleting={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}
