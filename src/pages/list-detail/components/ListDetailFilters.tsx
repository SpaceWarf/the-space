import { Filters } from "../../../components/filters";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
} from "../../../components/filters";

type ListDetailFiltersProps = {
  isExpanded: boolean;
  onToggle: () => void;
  hasActiveFilters: boolean;
  onReset: () => void;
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
  availableGenres: Array<{ id: number; name: string }>;
  selectedGenres: number[];
  onGenresChange: (genres: number[]) => void;
  yearIntervals: YearInterval[];
  onYearIntervalsChange: (intervals: YearInterval[]) => void;
};

/**
 * ListDetailFilters component
 * Displays collapsible filters section
 */
export function ListDetailFilters({
  isExpanded,
  onToggle,
  hasActiveFilters,
  onReset,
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
}: ListDetailFiltersProps) {
  return (
    <div
      className={`list-detail__filters-wrapper ${
        !isExpanded ? "list-detail__filters-wrapper--collapsed" : ""
      }`}
    >
      <div
        className={`list-detail__filters-header ${
          isExpanded ? "list-detail__filters-header--expanded" : ""
        }`}
      >
        <div
          className="list-detail__filters-header-content"
          onClick={onToggle}
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          aria-label={isExpanded ? "Collapse filters" : "Expand filters"}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onToggle();
            }
          }}
        >
          <div className="list-detail__filters-toggle">
            <div className="list-detail__filters-title-group">
              <i className="fas fa-filter list-detail__filters-icon" aria-hidden="true" />
              <h2 className="list-detail__filters-title">Filters</h2>
            </div>
          </div>
          <button
            type="button"
            className="list-detail__filters-reset"
            onClick={(e) => {
              e.stopPropagation();
              onReset();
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
            className={`fas fa-chevron-down list-detail__filters-arrow ${
              isExpanded ? "list-detail__filters-arrow--expanded" : ""
            }`}
            aria-hidden="true"
          />
        </div>
      </div>
      {isExpanded && (
        <div className="list-detail__filters-content">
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
            defaultSortOption="title_asc"
          />
        </div>
      )}
    </div>
  );
}


