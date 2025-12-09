import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Spinner } from "../../components/spinner/spinner";
import { ROUTES } from "../../constants";
import { DataContext } from "../../contexts/DataContext";
import {
  AddItemToListModal,
  CreateListModal,
  DeleteListModal,
  RemoveItemFromListModal,
} from "../../features/lists";
import {
  LibrarySections,
  useLibraryGroups,
  useLibraryItems,
} from "../../features/library";
import { useToast } from "../../hooks";
import { FirestoreService } from "../../services/firestore";
import type { ItemStatus } from "../../state/item";
import type { List } from "../../state/list";
import type { Ranking } from "../../state/ranking";
import { ErrorHandler } from "../../utils/errorHandler";
import { ListDetailFilters } from "./components/ListDetailFilters";
import { ListDetailHeader } from "./components/ListDetailHeader";
import { useListDetailFilters } from "./hooks/useListDetailFilters";
import { PageWrapper } from "../page-wrapper";
import "./list-detail.scss";

/**
 * ListDetail page component
 * Displays a single list with its items and filters
 */
export function ListDetail() {
  const { listId } = useParams<{ listId: string }>();
  const navigate = useNavigate();
  const {
    userData,
    lists: cachedLists,
    listsLoaded,
    rankings: cachedRankings,
    refreshLists,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const toast = useToast();
  /**
   * Find the cached list using useMemo to prevent unnecessary re-computations
   */
  const cachedList = useMemo(() => {
    if (!listId || !userData) {
      return null;
    }
    return cachedLists.find((l) => l.id === listId && l.userId === userData.id) || null;
  }, [listId, userData, cachedLists]);

  const [list, setList] = useState<List | null>(null);
  const [loading, setLoading] = useState(!listsLoaded || !cachedList);
  const [linkedRanking, setLinkedRanking] = useState<Ranking | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);
  const [removeItemId, setRemoveItemId] = useState<string | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  /**
   * Updates list from cache when cached list is found or cache is loaded
   */
  useEffect(() => {
    if (!listId || !userData) {
      setList(null);
      setLoading(false);
      return;
    }

    // If cache is loaded, use cached list or set to null if not found
    if (listsLoaded) {
      if (cachedList) {
        setList(cachedList);
        setLoading(false);
      } else {
        // List not found in cache - this shouldn't happen if lists were loaded properly
        setList(null);
        setLoading(false);
      }
    } else {
      // Cache not loaded yet, keep loading state
      setLoading(true);
    }
  }, [listId, userData, listsLoaded, cachedList]);

  /**
   * Loads linked ranking for this collection from cache
   */
  useEffect(() => {
    if (!listId || !userData) {
      setLinkedRanking(null);
      return;
    }

    // Get from cache synchronously
    const cachedLinkedRanking = cachedRankings.find(
      (r) => r.listId === listId && r.userId === userData.id
    );
    if (cachedLinkedRanking) {
      setLinkedRanking(cachedLinkedRanking);
    } else {
      setLinkedRanking(null);
    }
  }, [listId, userData, cachedRankings]);

  /**
   * Gets items from library that match the list's TMDB IDs
   */
  const listItems = useMemo(() => {
    if (!list) {
      return [];
    }
    return items.filter((item) => list.tmdbIds.includes(item.tmdbId));
  }, [items, list]);

  /**
   * Use filter hook for all filter state and logic
   */
  const {
    searchQuery,
    setSearchQuery,
    sortOption,
    setSortOption,
    mediaTypeFilter,
    setMediaTypeFilter,
    lengthIntervals,
    setLengthIntervals,
    downloadStatusFilter,
    setDownloadStatusFilter,
    selectedDirector,
    setSelectedDirector,
    selectedProductionCompany,
    setSelectedProductionCompany,
    ratingFilter,
    setRatingFilter,
    selectedGenres,
    setSelectedGenres,
    yearIntervals,
    setYearIntervals,
    availableDirectors,
    availableProductionCompanies,
    availableGenres,
    filteredAndSortedItems,
  } = useListDetailFilters(listItems);

  /**
   * Groups filtered and sorted items by status
   */
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);

  /**
   * Checks if any filter is active (not at default state)
   */
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    sortOption !== "title_asc" ||
    mediaTypeFilter !== "all" ||
    lengthIntervals.length > 0 ||
    downloadStatusFilter !== "all" ||
    selectedDirector !== null ||
    selectedProductionCompany !== null ||
    ratingFilter !== "all" ||
    selectedGenres.length > 0 ||
    yearIntervals.length > 0;

  /**
   * Resets all filters to default state
   */
  const handleResetFilters = () => {
    setSearchQuery("");
    setSortOption("title_asc");
    setMediaTypeFilter("all");
    setLengthIntervals([]);
    setDownloadStatusFilter("all");
    setSelectedDirector(null);
    setSelectedProductionCompany(null);
    setRatingFilter("all");
    setSelectedGenres([]);
    setYearIntervals([]);
  };


  /**
   * Handles refreshing list data after item is added
   */
  const handleItemAdded = async () => {
    if (!listId) {
      return;
    }
    // Refresh library items first to ensure new items are available
    await refreshItems();
      // Refresh lists in DataContext - the cached list will be updated automatically
      await refreshLists();
  };

  /**
   * Handles opening the remove item confirmation modal
   */
  const handleRemoveItemClick = (itemId: string) => {
    setRemoveItemId(itemId);
  };

  /**
   * Handles removing an item from the list
   */
  const handleRemoveItem = async () => {
    if (!list || !removeItemId) {
      return;
    }

    // Find the item to get its TMDB ID
    const item = listItems.find((i) => i.id === removeItemId);
    if (!item) {
      setRemoveItemId(null);
      return;
    }

    try {
      setIsRemoving(true);
      await FirestoreService.updateList(list.id, {
        tmdbIds: list.tmdbIds.filter((id) => id !== item.tmdbId),
      });

      // Sync to linked rankings (only remove from unranked)
      await FirestoreService.syncCollectionToRankings(
        list.id,
        undefined,
        item.tmdbId
      );

      // Refresh lists in DataContext - the cached list will be updated automatically
      await refreshLists();
      setRemoveItemId(null);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Remove Item from List");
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
    const item = listItems.find((i) => i.id === removeItemId);
    return item?.title ?? "Unknown";
  };

  /**
   * Handles status change for an item
   */
  const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
    try {
      await FirestoreService.updateItem(itemId, { status: newStatus });
      // Refresh items would be handled by useLibraryItems hook
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Item Status Update");
      toast(errorMessage, "error");
    }
  };

  /**
   * Handles editing the list name
   */
  const handleEditList = async (name: string) => {
    if (!list) {
      return;
    }
    try {
      await FirestoreService.updateList(list.id, { name });
      // Refresh lists in DataContext - the cached list will be updated automatically
      await refreshLists();
      setIsEditModalOpen(false);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Edit List");
      toast(errorMessage, "error");
      throw error;
    }
  };

  /**
   * Handles deleting the list
   */
  const handleDeleteList = async () => {
    if (!list) {
      return;
    }
    try {
      setIsDeleting(true);
      await FirestoreService.deleteList(list.id);
      // Refresh lists in DataContext so ListCard components on other pages update
      await refreshLists();
      navigate(ROUTES.COLLECTIONS);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete List");
      toast(errorMessage, "error");
      throw error;
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="list-detail-loading">
          <Spinner size="large" text="Loading list..." centered />
        </div>
      </PageWrapper>
    );
  }

  if (!list) {
    return (
      <PageWrapper>
        <div className="list-detail">
          <div className="list-detail__not-found">
            <h2>List not found</h2>
            <p>The list you're looking for doesn't exist or you don't have access to it.</p>
          </div>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="list-detail">
        <ListDetailHeader
          list={list}
          linkedRanking={linkedRanking}
          onEdit={() => setIsEditModalOpen(true)}
          onAddItem={() => setIsAddModalOpen(true)}
          onDelete={() => setIsDeleteModalOpen(true)}
        />

        <ListDetailFilters
          isExpanded={isFiltersExpanded}
          onToggle={() => setIsFiltersExpanded(!isFiltersExpanded)}
          hasActiveFilters={hasActiveFilters}
          onReset={handleResetFilters}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          sortOption={sortOption}
          onSortChange={setSortOption}
          mediaTypeFilter={mediaTypeFilter}
          onMediaTypeChange={setMediaTypeFilter}
          lengthIntervals={lengthIntervals}
          onLengthIntervalsChange={setLengthIntervals}
          downloadStatusFilter={downloadStatusFilter}
          onDownloadStatusChange={setDownloadStatusFilter}
          availableDirectors={availableDirectors}
          selectedDirector={selectedDirector}
          onDirectorChange={setSelectedDirector}
          availableProductionCompanies={availableProductionCompanies}
          selectedProductionCompany={selectedProductionCompany}
          onProductionCompanyChange={setSelectedProductionCompany}
          ratingFilter={ratingFilter}
          onRatingChange={setRatingFilter}
          availableGenres={availableGenres}
          selectedGenres={selectedGenres}
          onGenresChange={setSelectedGenres}
          yearIntervals={yearIntervals}
          onYearIntervalsChange={setYearIntervals}
        />

        <LibrarySections
          itemsByStatus={itemsByStatus}
          onStatusChange={handleStatusChange}
          onDelete={handleRemoveItemClick}
        />

        <AddItemToListModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          list={list}
          onItemAdded={handleItemAdded}
        />

        <DeleteListModal
          isOpen={isDeleteModalOpen}
          listName={list.name}
          onClose={() => setIsDeleteModalOpen(false)}
          onDelete={handleDeleteList}
          isDeleting={isDeleting}
        />

        <CreateListModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onCreate={handleEditList}
          initialName={list.name}
          isEditing={true}
        />

        <RemoveItemFromListModal
          isOpen={removeItemId !== null}
          itemTitle={getRemoveItemTitle()}
          onClose={() => setRemoveItemId(null)}
          onRemove={handleRemoveItem}
          isRemoving={isRemoving}
        />
      </div>
    </PageWrapper>
  );
}


