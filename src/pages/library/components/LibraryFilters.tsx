import { useEffect, useState } from "react";
import { Filters } from "../../../components/filters";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
} from "../../../components/filters";
type Genre = { id: number; name: string };

type LibraryFiltersProps = {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  sortOption: SortOption;
  onSortChange: (option: SortOption) => void;
  mediaTypeFilter: MediaTypeFilter;
  onMediaTypeChange: (filter: MediaTypeFilter) => void;
  lengthIntervals: LengthInterval[];
  onLengthIntervalsChange: (intervals: LengthInterval[]) => void;
  downloadStatusFilter: DownloadStatusFilter;
  onDownloadStatusChange: (filter: DownloadStatusFilter) => void;
  availableDirectors: string[];
  selectedDirector: string | null;
  onDirectorChange: (director: string | null) => void;
  availableProductionCompanies: string[];
  selectedProductionCompany: string | null;
  onProductionCompanyChange: (company: string | null) => void;
  availableProductionCountries: string[];
  selectedProductionCountry: string | null;
  onProductionCountryChange: (country: string | null) => void;
  ratingFilter: RatingFilter;
  onRatingChange: (filter: RatingFilter) => void;
  availableGenres: Genre[];
  selectedGenres: number[];
  onGenresChange: (genres: number[]) => void;
  yearIntervals: YearInterval[];
  onYearIntervalsChange: (intervals: YearInterval[]) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
};

/**
 * LibraryFilters component
 * Encapsulates the filter UI and logic for the Library page
 */
export function LibraryFilters({
  searchQuery,
  onSearchChange,
  sortOption,
  onSortChange,
  mediaTypeFilter,
  onMediaTypeChange,
  lengthIntervals,
  onLengthIntervalsChange,
  downloadStatusFilter,
  onDownloadStatusChange,
  availableDirectors,
  selectedDirector,
  onDirectorChange,
  availableProductionCompanies,
  selectedProductionCompany,
  onProductionCompanyChange,
  availableProductionCountries,
  selectedProductionCountry,
  onProductionCountryChange,
  ratingFilter,
  onRatingChange,
  availableGenres,
  selectedGenres,
  onGenresChange,
  yearIntervals,
  onYearIntervalsChange,
  hasActiveFilters,
  onResetFilters,
}: LibraryFiltersProps) {
  /**
   * Determines initial expanded state based on screen size
   * Collapsed by default on mobile (≤768px), expanded on desktop
   */
  const getInitialExpandedState = (): boolean => {
    if (typeof window === "undefined") {
      return true;
    }
    return window.innerWidth > 768;
  };

  const [isFiltersExpanded, setIsFiltersExpanded] = useState(getInitialExpandedState);

  /**
   * Updates expanded state when window is resized
   * Expands automatically when switching from mobile to desktop
   */
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 768 && !isFiltersExpanded) {
        setIsFiltersExpanded(true);
      }
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [isFiltersExpanded]);

  return (
    <div
      className={`library__filters-wrapper ${
        !isFiltersExpanded ? "library__filters-wrapper--collapsed" : ""
      }`}
    >
      <div
        className={`library__filters-header ${
          isFiltersExpanded ? "library__filters-header--expanded" : ""
        }`}
      >
        <div
          className="library__filters-header-content"
          onClick={() => setIsFiltersExpanded(!isFiltersExpanded)}
          role="button"
          tabIndex={0}
          aria-expanded={isFiltersExpanded}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setIsFiltersExpanded(!isFiltersExpanded);
            }
          }}
        >
          <div className="library__filters-toggle">
            <div className="library__filters-title-group">
              <i className="fas fa-filter library__filters-icon" aria-hidden="true" />
              <h2 className="library__filters-title">Filters</h2>
            </div>
          </div>
          <button
            type="button"
            className="library__filters-reset"
            onClick={(e) => {
              e.stopPropagation();
              onResetFilters();
            }}
            aria-label="Reset all filters"
            title="Reset all filters"
            style={{
              visibility: hasActiveFilters ? "visible" : "hidden",
              opacity: hasActiveFilters ? 1 : 0,
              pointerEvents: hasActiveFilters ? "auto" : "none",
            }}
          >
            <i className="fas fa-times" aria-hidden="true" />
          </button>
          <i
            className={`fas fa-chevron-down library__filters-arrow ${
              isFiltersExpanded ? "library__filters-arrow--expanded" : ""
            }`}
            aria-hidden="true"
          />
        </div>
      </div>
      {isFiltersExpanded && (
        <div className="library__filters-content">
          <Filters
            searchQuery={searchQuery}
            onSearchChange={onSearchChange}
            sortOption={sortOption}
            onSortChange={onSortChange}
            mediaTypeFilter={mediaTypeFilter}
            onMediaTypeChange={onMediaTypeChange}
            lengthIntervals={lengthIntervals}
            onLengthIntervalsChange={onLengthIntervalsChange}
            downloadStatusFilter={downloadStatusFilter}
            onDownloadStatusChange={onDownloadStatusChange}
            availableDirectors={availableDirectors}
            selectedDirector={selectedDirector}
            onDirectorChange={onDirectorChange}
            availableProductionCompanies={availableProductionCompanies}
            selectedProductionCompany={selectedProductionCompany}
            onProductionCompanyChange={onProductionCompanyChange}
            availableProductionCountries={availableProductionCountries}
            selectedProductionCountry={selectedProductionCountry}
            onProductionCountryChange={onProductionCountryChange}
            ratingFilter={ratingFilter}
            onRatingChange={onRatingChange}
            availableGenres={availableGenres}
            selectedGenres={selectedGenres}
            onGenresChange={onGenresChange}
            yearIntervals={yearIntervals}
            onYearIntervalsChange={onYearIntervalsChange}
            defaultSortOption="added_date_desc"
          />
        </div>
      )}
    </div>
  );
}

