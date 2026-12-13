import { FilterPanel, Filters, LIBRARY_SEARCH_PLACEHOLDER } from "../../../components/filters";
import type { LibraryFilterState } from "../../../state/library-filter";

type ListDetailFiltersProps = {
  hasActiveFilters: boolean;
  onReset: () => void;
  /** The typed filter model */
  filters: LibraryFilterState;
  /** Applies a partial update to the model */
  onPatch: (partial: Partial<LibraryFilterState>) => void;
  availableDirectors: string[];
  availableProductionCompanies: string[];
  availableProductionCountries: string[];
  availableGenres: Array<{ id: number; name: string }>;
};

/**
 * ListDetailFilters component
 * The List Detail page's filter panel: the shared collapsible chrome wrapped
 * around the shared filter grid. Expand/collapse state lives in the chrome.
 */
export function ListDetailFilters({
  hasActiveFilters,
  onReset,
  filters,
  onPatch,
  availableDirectors,
  availableProductionCompanies,
  availableProductionCountries,
  availableGenres,
}: ListDetailFiltersProps) {
  return (
    <FilterPanel hasActiveFilters={hasActiveFilters} onReset={onReset}>
      <Filters
        searchQuery={filters.searchQuery}
        onSearchChange={(searchQuery) => onPatch({ searchQuery })}
        searchPlaceholder={LIBRARY_SEARCH_PLACEHOLDER}
        mediaTypeFilter={filters.mediaTypeFilter}
        onMediaTypeChange={(mediaTypeFilter) => onPatch({ mediaTypeFilter })}
        lengthIntervals={filters.lengthIntervals}
        onLengthIntervalsChange={(lengthIntervals) =>
          onPatch({ lengthIntervals })
        }
        downloadStatusFilter={filters.downloadStatusFilter}
        onDownloadStatusChange={(downloadStatusFilter) =>
          onPatch({ downloadStatusFilter })
        }
        availableDirectors={availableDirectors}
        selectedDirector={filters.director}
        onDirectorChange={(director) => onPatch({ director })}
        availableProductionCompanies={availableProductionCompanies}
        selectedProductionCompany={filters.productionCompany}
        onProductionCompanyChange={(productionCompany) =>
          onPatch({ productionCompany })
        }
        availableProductionCountries={availableProductionCountries}
        selectedProductionCountry={filters.productionCountry}
        onProductionCountryChange={(productionCountry) =>
          onPatch({ productionCountry })
        }
        ratingFilter={filters.ratingFilter}
        onRatingChange={(ratingFilter) => onPatch({ ratingFilter })}
        availableGenres={availableGenres}
        selectedGenres={filters.genreIds}
        onGenresChange={(genreIds) => onPatch({ genreIds })}
        decade={filters.decade}
        onDecadeChange={(decade) => onPatch({ decade })}
        year={filters.year}
        onYearChange={(year) => onPatch({ year })}
      />
    </FilterPanel>
  );
}
