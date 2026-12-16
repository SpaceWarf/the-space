import { useContext, useMemo, useState } from "react";
import { DeleteConfirmModal } from "../../components/delete-confirm-modal";
import { EmptyState } from "../../components/empty-state";
import { Button } from "../../components/button";
import { SortMenu } from "../../components/sort-menu";
import { SORT_MENU_OPTIONS } from "../../components/filters";
import { ViewControls } from "../../components/view-controls";
import {
  ExportCsvModal,
  ITEM_EXPORT_COLUMNS,
  buildExportFilename,
} from "../../components/export-csv";
import { DataContext } from "../../contexts/DataContext";
import {
  AddItemModal,
  LibraryHeader,
  LibrarySections,
  SavedFiltersBar,
  SaveFiltersButton,
  useLibraryFilters,
  useLibraryGroups,
  useLibraryItems,
  useSavedFilters,
} from "../../features/library";
import { useLists } from "../../features/lists";
import { useRankings } from "../../features/rankings";
import { useDeleteItem, useItemMembership, useLibraryFilterState, useToast } from "../../hooks";
import { ITEM_STATUS } from "../../constants";
import { FirestoreService } from "../../services/firestore";
import type { Item } from "../../state/item";
import type { TmdbEnrichedItem } from "../../state/tmdb";
import { ErrorHandler } from "../../utils/errorHandler";
import { LibraryFilters } from "./components/LibraryFilters";
import "./library.scss";
import { PageWrapper } from "../page-wrapper";

/**
 * Library page component
 * Displays user's library with filtering, sorting, and item management
 */
export function Library() {
  const {
    userData,
    seerrMedia,
    seerrError,
    refreshMedia,
  } = useContext(DataContext);
  const { items, refreshItems } = useLibraryItems();
  const { lists, refreshLists } = useLists();
  const { rankings, refreshRankings } = useRankings();
  const { savedFilters } = useSavedFilters();
  const toast = useToast();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const {
    deleteItemId,
    deleteLockCount,
    isAdminLocked,
    isDeleting,
    getDeleteItem,
    getDeleteItemTitle,
    getDeleteItemHasFiles,
    handleDeleteClick,
    handleDeleteFiles,
    handleDeleteFromLibrary,
    handleDeleteBoth,
    handleClose: handleDeleteClose,
  } = useDeleteItem({
    items,
    seerrMedia,
    seerrError,
    refreshItems,
    refreshMedia,
    toast,
    titleFallback: "this item",
  });

  // One typed filter model: URL-synced, localStorage-persisted, preset-ready.
  const {
    filters,
    patch,
    resetFilters,
    availableDirectors,
    availableProductionCompanies,
    availableProductionCountries,
    availableGenres,
    hasActiveFilters,
    currentFilterSnapshot,
    applyFilterSnapshot,
    statusFilterFromUrl,
  } = useLibraryFilterState({
    items,
    defaultSort: "added_date_desc",
    sortStorageKey: "space.library.sort",
    groupByStorageKey: "space.library.groupBy",
    defaultGroupBy: "status",
  });

  // Filter and sort items (the pure derive step over the model; the watched-date
  // filter is applied inside, after the sort, so sort order is preserved).
  const filteredAndSortedItems = useLibraryFilters(items, filters);

  /**
   * Human label for the active watched-date filter banner
   */
  const watchedFilterLabel = useMemo(() => {
    if (!filters.watchedFilter) {
      return "";
    }
    const { start, end } = filters.watchedFilter;
    const sameDay =
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate();
    return sameDay
      ? `on ${start.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : `in ${start.toLocaleDateString("en-US", { month: "long", year: "numeric" })}`;
  }, [filters.watchedFilter]);

  // Group items by status
  const itemsByStatus = useLibraryGroups(filteredAndSortedItems);

  // Genre id -> name lookup so saved-filter tooltips can show readable genres
  const genreNamesById = useMemo(
    () => new Map(availableGenres.map((genre) => [genre.id, genre.name])),
    [availableGenres]
  );

  /**
   * Handles adding a new item
   */
  const handleAddItem = async (
    enrichedItem: TmdbEnrichedItem,
    seasonNumber?: number
  ) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }

    // Create item data
    // Only include seasonNumber if it's defined (for TV shows)
    const itemData: Omit<
      Item,
      "id" | "userId" | "createdAt" | "updatedAt" | "deleted"
    > = {
      ...enrichedItem,
      status: ITEM_STATUS.TO_WATCH,
      ...(seasonNumber !== undefined && { seasonNumber }),
    };

    await FirestoreService.createItem(userData.id, itemData);
    await refreshItems();
  };

  // Item membership handlers (status, add/remove from collections and
  // rankings) live in the shared hook so every page behaves identically.
  const {
    handleStatusChange,
    addLibraryItemToList: handleAddToList,
    removeLibraryItemFromList: handleRemoveFromList,
    addLibraryItemToRanking: handleAddToRanking,
    removeLibraryItemFromRanking: handleRemoveFromRanking,
  } = useItemMembership({
    items,
    userData,
    refreshItems,
    refreshLists,
    refreshRankings,
  });

  /**
   * Handles saving the current filter panel state as a named preset.
   * Throws on failure so the save modal can surface the error.
   */
  const handleSaveSavedFilter = async (name: string) => {
    if (!userData) {
      throw new Error("User not authenticated");
    }
    await FirestoreService.createSavedFilter(
      userData.id,
      name,
      currentFilterSnapshot
    );
  };

  /**
   * Handles deleting a saved filter preset
   */
  const handleDeleteSavedFilter = async (savedFilterId: string) => {
    try {
      await FirestoreService.deleteSavedFilter(savedFilterId);
    } catch (error) {
      const errorMessage = ErrorHandler.handle(error, "Delete Saved Filter");
      toast(errorMessage, "error");
    }
  };

  return (
    <PageWrapper>
      <div className="library">
        <LibraryHeader
          onAddItem={() => setIsAddModalOpen(true)}
          onExport={() => setIsExportOpen(true)}
        />

        <LibraryFilters
          filters={filters}
          onPatch={patch}
          availableDirectors={availableDirectors}
          availableProductionCompanies={availableProductionCompanies}
          availableProductionCountries={availableProductionCountries}
          availableGenres={availableGenres}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
        />

        {filters.watchedFilter && (
          <div className="library__watched-banner" role="status">
            <i className="fas fa-calendar-check" aria-hidden="true" />
            <span>
              Filtered to items watched {watchedFilterLabel}
            </span>
            <button
              type="button"
              className="library__watched-banner-clear"
              onClick={() => patch({ watchedFilter: null })}
            >
              Clear
            </button>
          </div>
        )}

        <div className="library__view-controls">
          <div className="library__saved-filters-group">
            <SaveFiltersButton onSave={handleSaveSavedFilter} />
            <SavedFiltersBar
              savedFilters={savedFilters}
              genreNamesById={genreNamesById}
              onApply={applyFilterSnapshot}
              onDelete={handleDeleteSavedFilter}
            />
          </div>
          <SortMenu
            options={SORT_MENU_OPTIONS}
            value={filters.sort}
            onChange={(sort) => patch({ sort })}
          />
          <ViewControls
            groupBy={filters.groupBy}
            onGroupByChange={(groupBy) => patch({ groupBy })}
          />
        </div>

        {/* Result count: shown whenever any filter is active, so the user
            sees how the library narrows and screen readers announce updates
            (role="status"). Y is the unfiltered library size (013). */}
        {hasActiveFilters && items.length > 0 && (
          <p className="library__result-count" role="status">
            Showing {filteredAndSortedItems.length} of {items.length}{" "}
            {items.length === 1 ? "item" : "items"}
          </p>
        )}

        {items.length === 0 ? (
          <EmptyState
            icon="fa-film"
            title="Your library is empty"
            description="Discover movies and TV shows to add to your collection."
            action={
              <Button variant="primary" to="/discover">
                <i className="fas fa-compass" aria-hidden="true" /> Discover
              </Button>
            }
            secondaryAction={
              <Button variant="secondary" onClick={() => setIsAddModalOpen(true)}>
                <i className="fas fa-plus" aria-hidden="true" />
                <span>Add manually</span>
              </Button>
            }
          />
        ) : filteredAndSortedItems.length === 0 && hasActiveFilters ? (
          <EmptyState
            icon="fa-filter"
            title="No items match your filters"
            description="None of the items in your library match the current filters."
            action={
              <button onClick={resetFilters}>
                <i className="fas fa-times" /> Clear all filters
              </button>
            }
          />
        ) : (
          <LibrarySections
            key={`${filters.groupBy}-${filters.sort}`}
            itemsByStatus={itemsByStatus}
            sortedItems={filteredAndSortedItems}
            onStatusChange={handleStatusChange}
            onDelete={handleDeleteClick}
            lists={lists}
            onAddToList={handleAddToList}
            onRemoveFromList={handleRemoveFromList}
            rankings={rankings}
            onAddToRanking={handleAddToRanking}
            onRemoveFromRanking={handleRemoveFromRanking}
            expandedStatus={statusFilterFromUrl}
            groupBy={filters.groupBy}
          />
        )}

        <AddItemModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onAddItem={handleAddItem}
          existingItems={items}
        />

        {/* CSV export (024): rows are exactly the filtered + sorted view
            above, so active filters decide what lands in the file. */}
        <ExportCsvModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          title="Export Library"
          columns={ITEM_EXPORT_COLUMNS}
          rows={filteredAndSortedItems}
          filename={buildExportFilename("library")}
          storageKey="space.export.columns.library"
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
          itemSeasonNumber={getDeleteItem()?.seasonNumber}
          onClose={handleDeleteClose}
          onDeleteFiles={handleDeleteFiles}
          onDeleteFromLibrary={handleDeleteFromLibrary}
          onDeleteBoth={handleDeleteBoth}
          isDeleting={isDeleting}
        />
      </div>
    </PageWrapper>
  );
}
