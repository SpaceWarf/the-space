import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
} from "./types";
import { DirectorFilter } from "./DirectorFilter";
import { DownloadStatusFilter as DownloadStatusFilterComponent } from "./DownloadStatusFilter";
import { GenreFilter } from "./GenreFilter";
import { LengthFilter } from "./LengthFilter";
import { MediaTypeFilter as MediaTypeFilterComponent } from "./MediaTypeFilter";
import { ProductionCompanyFilter } from "./ProductionCompanyFilter";
import { ProductionCountryFilter } from "./ProductionCountryFilter";
import { RatingFilter as RatingFilterComponent } from "./RatingFilter";
import { SearchInput } from "./SearchInput";
import { SortFilter } from "./SortFilter";
import { YearFilter } from "./YearFilter";
import "./filters.scss";

/**
 * Filters component props
 */
type FiltersProps = {
  /** Current search query */
  searchQuery: string;
  /** Search query change handler */
  onSearchChange: (query: string) => void;
  /** Current sort option */
  sortOption: SortOption;
  /** Sort option change handler */
  onSortChange: (option: SortOption) => void;
  /** Current media type filter */
  mediaTypeFilter: MediaTypeFilter;
  /** Media type filter change handler */
  onMediaTypeChange: (filter: MediaTypeFilter) => void;
  /** Selected length intervals */
  lengthIntervals: LengthInterval[];
  /** Length intervals change handler */
  onLengthIntervalsChange: (intervals: LengthInterval[]) => void;
  /** Current download status filter */
  downloadStatusFilter: DownloadStatusFilter;
  /** Download status filter change handler */
  onDownloadStatusChange: (filter: DownloadStatusFilter) => void;
  /** Available directors */
  availableDirectors: string[];
  /** Selected director */
  selectedDirector: string | null;
  /** Director change handler */
  onDirectorChange: (director: string | null) => void;
  /** Available production companies */
  availableProductionCompanies: string[];
  /** Selected production company */
  selectedProductionCompany: string | null;
  /** Production company change handler */
  onProductionCompanyChange: (company: string | null) => void;
  /** Available production countries */
  availableProductionCountries: string[];
  /** Selected production country */
  selectedProductionCountry: string | null;
  /** Production country change handler */
  onProductionCountryChange: (country: string | null) => void;
  /** Current rating filter */
  ratingFilter: RatingFilter;
  /** Rating filter change handler */
  onRatingChange: (filter: RatingFilter) => void;
  /** Available genres */
  availableGenres: Array<{ id: number; name: string }>;
  /** Selected genre IDs */
  selectedGenres: number[];
  /** Genres change handler */
  onGenresChange: (genres: number[]) => void;
  /** Selected year intervals */
  yearIntervals: YearInterval[];
  /** Year intervals change handler */
  onYearIntervalsChange: (intervals: YearInterval[]) => void;
  /** Default sort option */
  defaultSortOption?: SortOption;
};

/**
 * Filters component
 * Provides filtering and sorting options for the library
 */
export function Filters({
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
  defaultSortOption = "added_date_desc",
}: FiltersProps) {
  return (
    <div className="filters">
      <SearchInput
        value={searchQuery}
        onChange={onSearchChange}
        placeholder="Search by name..."
        id="search"
        label="Search"
      />

      <SortFilter
        sortOption={sortOption}
        onSortChange={onSortChange}
        defaultSortOption={defaultSortOption}
      />

      <MediaTypeFilterComponent
        mediaTypeFilter={mediaTypeFilter}
        onMediaTypeChange={onMediaTypeChange}
      />

      <LengthFilter
        lengthIntervals={lengthIntervals}
        onLengthIntervalsChange={onLengthIntervalsChange}
      />

      <DownloadStatusFilterComponent
        downloadStatusFilter={downloadStatusFilter}
        onDownloadStatusChange={onDownloadStatusChange}
      />

      <DirectorFilter
        availableDirectors={availableDirectors}
        selectedDirector={selectedDirector}
        onDirectorChange={onDirectorChange}
      />

      <ProductionCompanyFilter
        availableProductionCompanies={availableProductionCompanies}
        selectedProductionCompany={selectedProductionCompany}
        onProductionCompanyChange={onProductionCompanyChange}
      />

      <ProductionCountryFilter
        availableProductionCountries={availableProductionCountries}
        selectedProductionCountry={selectedProductionCountry}
        onProductionCountryChange={onProductionCountryChange}
      />

      <RatingFilterComponent
        ratingFilter={ratingFilter}
        onRatingChange={onRatingChange}
      />

      <GenreFilter
        availableGenres={availableGenres}
        selectedGenres={selectedGenres}
        onGenresChange={onGenresChange}
      />

      <YearFilter
        yearIntervals={yearIntervals}
        onYearIntervalsChange={onYearIntervalsChange}
      />
    </div>
  );
}

// Re-export types for convenience
export type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
} from "./types";

/**
 * Compound component pattern for Filters
 * Allows flexible composition of filter components
 * 
 * Example usage:
 * ```tsx
 * <Filters>
 *   <Filters.Search value={query} onChange={setQuery} />
 *   <Filters.Sort option={sort} onChange={setSort} />
 *   <Filters.MediaType filter={type} onChange={setType} />
 * </Filters>
 * ```
 */
Filters.Search = SearchInput;
Filters.Sort = SortFilter;
Filters.MediaType = MediaTypeFilterComponent;
Filters.Length = LengthFilter;
Filters.DownloadStatus = DownloadStatusFilterComponent;
Filters.Director = DirectorFilter;
Filters.ProductionCompany = ProductionCompanyFilter;
Filters.ProductionCountry = ProductionCountryFilter;
Filters.Rating = RatingFilterComponent;
Filters.Genre = GenreFilter;
Filters.Year = YearFilter;
