import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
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
 * Placeholder documenting the fields the shared library search matches
 * (title, genre names, director/creator, release year — 013).
 */
export const LIBRARY_SEARCH_PLACEHOLDER =
  "Search title, genre, director, year...";

/**
 * Filters component props
 */
type FiltersProps = {
  /** Current search query */
  searchQuery: string;
  /** Search query change handler */
  onSearchChange: (query: string) => void;
  /** Search input placeholder (default: "Search by name...") */
  searchPlaceholder?: string;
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
  /** Selected decade start year (null = any decade) */
  decade: number | null;
  /** Decade change handler */
  onDecadeChange: (decade: number | null) => void;
  /** Selected exact release year within the decade (null = any year) */
  year: number | null;
  /** Year change handler */
  onYearChange: (year: number | null) => void;
};

/**
 * Filters component
 * Provides filtering and sorting options for the library
 */
export function Filters({
  searchQuery,
  onSearchChange,
  searchPlaceholder,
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
  decade,
  onDecadeChange,
  year,
  onYearChange,
}: FiltersProps) {
  return (
    <div className="filters">
      <SearchInput
        value={searchQuery}
        onChange={onSearchChange}
        placeholder={searchPlaceholder}
        id="search"
        label="Search"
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
        decade={decade}
        onDecadeChange={onDecadeChange}
        year={year}
        onYearChange={onYearChange}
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
