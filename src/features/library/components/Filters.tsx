import { useEffect, useRef, useState } from "react";
import "../styles/filters.scss";

/**
 * Sort options
 */
export type SortOption =
  | "title_asc"
  | "title_desc"
  | "release_date_asc"
  | "release_date_desc"
  | "rating_asc"
  | "rating_desc"
  | "added_date_asc"
  | "added_date_desc";

/**
 * Media type filter
 */
export type MediaTypeFilter = "all" | "movie" | "tv";

/**
 * Length filter interval
 */
export type LengthInterval =
  | "less_than_60"
  | "60_90"
  | "90_120"
  | "more_than_120";

/**
 * Year filter interval
 */
export type YearInterval =
  | "before_1940"
  | "1940s"
  | "1950s"
  | "1960s"
  | "1970s"
  | "1980s"
  | "1990s"
  | "2000s"
  | "2010s"
  | "2020s";

/**
 * Download status filter
 */
export type DownloadStatusFilter = "all" | "fetching" | "downloaded" | "none";

/**
 * Rating filter (minimum rating)
 */
export type RatingFilter =
  | "all"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "10";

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
  ratingFilter,
  onRatingChange,
  availableGenres,
  selectedGenres,
  onGenresChange,
  yearIntervals,
  onYearIntervalsChange,
  defaultSortOption = "added_date_desc",
}: FiltersProps) {
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const [isMediaTypeDropdownOpen, setIsMediaTypeDropdownOpen] = useState(false);
  const [isLengthDropdownOpen, setIsLengthDropdownOpen] = useState(false);
  const [isDownloadStatusDropdownOpen, setIsDownloadStatusDropdownOpen] =
    useState(false);
  const [isDirectorDropdownOpen, setIsDirectorDropdownOpen] = useState(false);
  const [isProductionCompanyDropdownOpen, setIsProductionCompanyDropdownOpen] =
    useState(false);
  const [isRatingDropdownOpen, setIsRatingDropdownOpen] = useState(false);
  const [isGenreDropdownOpen, setIsGenreDropdownOpen] = useState(false);
  const [isYearDropdownOpen, setIsYearDropdownOpen] = useState(false);
  const [directorSearchQuery, setDirectorSearchQuery] = useState("");
  const [productionCompanySearchQuery, setProductionCompanySearchQuery] =
    useState("");
  const [genreSearchQuery, setGenreSearchQuery] = useState("");
  const sortDropdownRef = useRef<HTMLDivElement>(null);
  const mediaTypeDropdownRef = useRef<HTMLDivElement>(null);
  const lengthDropdownRef = useRef<HTMLDivElement>(null);
  const downloadStatusDropdownRef = useRef<HTMLDivElement>(null);
  const directorDropdownRef = useRef<HTMLDivElement>(null);
  const productionCompanyDropdownRef = useRef<HTMLDivElement>(null);
  const ratingDropdownRef = useRef<HTMLDivElement>(null);
  const genreDropdownRef = useRef<HTMLDivElement>(null);
  const yearDropdownRef = useRef<HTMLDivElement>(null);

  /**
   * Handles length interval toggle
   */
  const handleLengthToggle = (interval: LengthInterval) => {
    if (lengthIntervals.includes(interval)) {
      onLengthIntervalsChange(lengthIntervals.filter((i) => i !== interval));
    } else {
      onLengthIntervalsChange([...lengthIntervals, interval]);
    }
  };

  /**
   * Gets length interval label
   */
  const getLengthLabel = (interval: LengthInterval): string => {
    switch (interval) {
      case "less_than_60":
        return "Less than 1h";
      case "60_90":
        return "1h - 1h30";
      case "90_120":
        return "1h30 - 2h";
      case "more_than_120":
        return "More than 2h";
    }
  };

  /**
   * Handles year interval toggle
   */
  const handleYearToggle = (interval: YearInterval) => {
    if (yearIntervals.includes(interval)) {
      onYearIntervalsChange(yearIntervals.filter((i) => i !== interval));
    } else {
      onYearIntervalsChange([...yearIntervals, interval]);
    }
  };

  /**
   * Gets the label for a year interval
   */
  const getYearLabel = (interval: YearInterval): string => {
    switch (interval) {
      case "before_1940":
        return "Before 1940";
      case "1940s":
        return "1940s";
      case "1950s":
        return "1950s";
      case "1960s":
        return "1960s";
      case "1970s":
        return "1970s";
      case "1980s":
        return "1980s";
      case "1990s":
        return "1990s";
      case "2000s":
        return "2000s";
      case "2010s":
        return "2010s";
      case "2020s":
        return "2020s";
      default:
        return "";
    }
  };

  /**
   * Gets sort option label
   */
  const getSortLabel = (option: SortOption): string => {
    switch (option) {
      case "title_asc":
        return "Title (A-Z)";
      case "title_desc":
        return "Title (Z-A)";
      case "release_date_desc":
        return "Release Date (Newest)";
      case "release_date_asc":
        return "Release Date (Oldest)";
      case "rating_desc":
        return "Rating (Highest)";
      case "rating_asc":
        return "Rating (Lowest)";
      case "added_date_desc":
        return "Added Date (Newest)";
      case "added_date_asc":
        return "Added Date (Oldest)";
    }
  };

  /**
   * Gets media type label
   */
  const getMediaTypeLabel = (filter: MediaTypeFilter): string => {
    switch (filter) {
      case "all":
        return "All Types";
      case "movie":
        return "Movies";
      case "tv":
        return "TV Series";
    }
  };

  /**
   * Gets download status label
   */
  const getDownloadStatusLabel = (filter: DownloadStatusFilter): string => {
    switch (filter) {
      case "all":
        return "All Statuses";
      case "fetching":
        return "Fetching";
      case "downloaded":
        return "Downloaded";
      case "none":
        return "Not Downloaded";
    }
  };

  /**
   * Gets rating filter label
   */
  const getRatingLabel = (filter: RatingFilter): string => {
    switch (filter) {
      case "all":
        return "All Ratings";
      case "1":
        return "1+";
      case "2":
        return "2+";
      case "3":
        return "3+";
      case "4":
        return "4+";
      case "5":
        return "5+";
      case "6":
        return "6+";
      case "7":
        return "7+";
      case "8":
        return "8+";
      case "9":
        return "9+";
      case "10":
        return "10";
    }
  };

  /**
   * Filters directors based on search query
   */
  const filteredDirectors = availableDirectors.filter((director) =>
    director.toLowerCase().includes(directorSearchQuery.toLowerCase().trim())
  );

  /**
   * Filters production companies based on search query
   */
  const filteredProductionCompanies = availableProductionCompanies.filter(
    (company) =>
      company.toLowerCase().includes(productionCompanySearchQuery.toLowerCase().trim())
  );

  /**
   * Filters genres based on search query
   */
  const filteredGenres = availableGenres.filter((genre) =>
    genre.name.toLowerCase().includes(genreSearchQuery.toLowerCase().trim())
  );

  /**
   * Handles genre toggle
   */
  const handleGenreToggle = (genreId: number) => {
    if (selectedGenres.includes(genreId)) {
      onGenresChange(selectedGenres.filter((id) => id !== genreId));
    } else {
      onGenresChange([...selectedGenres, genreId]);
    }
  };

  /**
   * Closes dropdowns when clicking outside
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        sortDropdownRef.current &&
        !sortDropdownRef.current.contains(event.target as Node)
      ) {
        setIsSortDropdownOpen(false);
      }
      if (
        mediaTypeDropdownRef.current &&
        !mediaTypeDropdownRef.current.contains(event.target as Node)
      ) {
        setIsMediaTypeDropdownOpen(false);
      }
      if (
        lengthDropdownRef.current &&
        !lengthDropdownRef.current.contains(event.target as Node)
      ) {
        setIsLengthDropdownOpen(false);
      }
      if (
        downloadStatusDropdownRef.current &&
        !downloadStatusDropdownRef.current.contains(event.target as Node)
      ) {
        setIsDownloadStatusDropdownOpen(false);
      }
      if (
        directorDropdownRef.current &&
        !directorDropdownRef.current.contains(event.target as Node)
      ) {
        setIsDirectorDropdownOpen(false);
        setDirectorSearchQuery("");
      }
      if (
        productionCompanyDropdownRef.current &&
        !productionCompanyDropdownRef.current.contains(event.target as Node)
      ) {
        setIsProductionCompanyDropdownOpen(false);
        setProductionCompanySearchQuery("");
      }
      if (
        ratingDropdownRef.current &&
        !ratingDropdownRef.current.contains(event.target as Node)
      ) {
        setIsRatingDropdownOpen(false);
      }
      if (
        genreDropdownRef.current &&
        !genreDropdownRef.current.contains(event.target as Node)
      ) {
        setIsGenreDropdownOpen(false);
        setGenreSearchQuery("");
      }
      if (
        yearDropdownRef.current &&
        !yearDropdownRef.current.contains(event.target as Node)
      ) {
        setIsYearDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div className="filters">
      {/* Search */}
      <div className="filters__group">
        <label htmlFor="search" className="filters__label">
          Search
        </label>
        <div className="filters__input-wrapper">
        <input
          id="search"
          type="text"
          className="filters__input input-primary"
          placeholder="Search by name..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
          {searchQuery.trim() !== "" && (
            <button
              type="button"
              className="filters__clear"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              title="Clear search"
            >
              <i className="fas fa-times" />
            </button>
          )}
        </div>
      </div>

      {/* Sort */}
      <div className="filters__group">
        <label className="filters__label">Sort By</label>
        <div className="filters__dropdown-container" ref={sortDropdownRef}>
          <button
            type="button"
            className="filters__dropdown-button"
            onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
            aria-expanded={isSortDropdownOpen}
          >
            <span className="filters__dropdown-button-text">
            {getSortLabel(sortOption)}
            </span>
            <div className="filters__dropdown-button-actions">
              {sortOption !== defaultSortOption && (
                <button
                  type="button"
                  className="filters__clear filters__clear--inline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSortChange(defaultSortOption);
                  }}
                  aria-label="Clear sort"
                  title="Clear sort"
                >
                  <i className="fas fa-times" />
                </button>
              )}
            <i className="fas fa-chevron-down" />
            </div>
          </button>
          {isSortDropdownOpen && (
            <div className="filters__dropdown">
              {(
                [
                "title_asc",
                "title_desc",
                "release_date_desc",
                "release_date_asc",
                "rating_desc",
                "rating_asc",
                "added_date_desc",
                "added_date_asc",
                ] as SortOption[]
              ).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`filters__dropdown-option ${
                    sortOption === option
                      ? "filters__dropdown-option--selected"
                      : ""
                  }`}
                  onClick={() => {
                    onSortChange(option);
                    setIsSortDropdownOpen(false);
                  }}
                >
                  {getSortLabel(option)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Media Type */}
      <div className="filters__group">
        <label className="filters__label">Media Type</label>
        <div className="filters__dropdown-container" ref={mediaTypeDropdownRef}>
          <button
            type="button"
            className="filters__dropdown-button"
            onClick={() => setIsMediaTypeDropdownOpen(!isMediaTypeDropdownOpen)}
            aria-expanded={isMediaTypeDropdownOpen}
          >
            <span className="filters__dropdown-button-text">
            {getMediaTypeLabel(mediaTypeFilter)}
            </span>
            <div className="filters__dropdown-button-actions">
              {mediaTypeFilter !== "all" && (
                <button
                  type="button"
                  className="filters__clear filters__clear--inline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onMediaTypeChange("all");
                  }}
                  aria-label="Clear media type"
                  title="Clear media type"
                >
                  <i className="fas fa-times" />
                </button>
              )}
            <i className="fas fa-chevron-down" />
            </div>
          </button>
          {isMediaTypeDropdownOpen && (
            <div className="filters__dropdown">
              {(["all", "movie", "tv"] as MediaTypeFilter[]).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={`filters__dropdown-option ${
                    mediaTypeFilter === filter
                      ? "filters__dropdown-option--selected"
                      : ""
                  }`}
                  onClick={() => {
                    onMediaTypeChange(filter);
                    setIsMediaTypeDropdownOpen(false);
                  }}
                >
                  {getMediaTypeLabel(filter)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Length Filter */}
      <div className="filters__group">
        <label className="filters__label">Length</label>
        <div className="filters__dropdown-container" ref={lengthDropdownRef}>
          <button
            type="button"
            className="filters__dropdown-button"
            onClick={() => setIsLengthDropdownOpen(!isLengthDropdownOpen)}
            aria-expanded={isLengthDropdownOpen}
          >
            <span className="filters__dropdown-button-text">
            {lengthIntervals.length === 0
              ? "All Lengths"
              : lengthIntervals.length === 1
                ? getLengthLabel(lengthIntervals[0])
                : `${lengthIntervals.length} selected`}
            </span>
            <div className="filters__dropdown-button-actions">
              {lengthIntervals.length > 0 && (
                <button
                  type="button"
                  className="filters__clear filters__clear--inline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLengthIntervalsChange([]);
                  }}
                  aria-label="Clear length filter"
                  title="Clear length filter"
                >
                  <i className="fas fa-times" />
                </button>
              )}
            <i className="fas fa-chevron-down" />
            </div>
          </button>
          {isLengthDropdownOpen && (
            <div className="filters__dropdown">
              {(
                [
                  "less_than_60",
                  "60_90",
                  "90_120",
                  "more_than_120",
                ] as LengthInterval[]
              ).map((interval) => (
                  <label
                    key={interval}
                    className="filters__dropdown-option filters__dropdown-option--checkbox"
                  >
                    <input
                      type="checkbox"
                      checked={lengthIntervals.includes(interval)}
                      onChange={() => handleLengthToggle(interval)}
                    />
                    <span>{getLengthLabel(interval)}</span>
                  </label>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Download Status Filter */}
      <div className="filters__group">
        <label className="filters__label">Download Status</label>
        <div
          className="filters__dropdown-container"
          ref={downloadStatusDropdownRef}
        >
          <button
            type="button"
            className="filters__dropdown-button"
            onClick={() =>
              setIsDownloadStatusDropdownOpen(!isDownloadStatusDropdownOpen)
            }
            aria-expanded={isDownloadStatusDropdownOpen}
          >
            <span className="filters__dropdown-button-text">
              {getDownloadStatusLabel(downloadStatusFilter)}
            </span>
            <div className="filters__dropdown-button-actions">
              {downloadStatusFilter !== "all" && (
                <button
                  type="button"
                  className="filters__clear filters__clear--inline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDownloadStatusChange("all");
                  }}
                  aria-label="Clear download status"
                  title="Clear download status"
                >
                  <i className="fas fa-times" />
                </button>
              )}
              <i className="fas fa-chevron-down" />
            </div>
          </button>
          {isDownloadStatusDropdownOpen && (
            <div className="filters__dropdown">
              {(
                [
                  "all",
                  "fetching",
                  "downloaded",
                  "none",
                ] as DownloadStatusFilter[]
              ).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={`filters__dropdown-option ${
                    downloadStatusFilter === filter
                      ? "filters__dropdown-option--selected"
                      : ""
                  }`}
                  onClick={() => {
                    onDownloadStatusChange(filter);
                    setIsDownloadStatusDropdownOpen(false);
                  }}
                >
                  {getDownloadStatusLabel(filter)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Director Filter */}
      {availableDirectors.length > 0 && (
        <div className="filters__group">
          <label className="filters__label">Director / Creator</label>
          <div
            className="filters__dropdown-container"
            ref={directorDropdownRef}
          >
            <button
              type="button"
              className="filters__dropdown-button"
              onClick={() => setIsDirectorDropdownOpen(!isDirectorDropdownOpen)}
              aria-expanded={isDirectorDropdownOpen}
            >
              <span className="filters__dropdown-button-text">
                {selectedDirector || "All Directors / Creators"}
              </span>
              <div className="filters__dropdown-button-actions">
                {selectedDirector !== null && (
                  <button
                    type="button"
                    className="filters__clear filters__clear--inline"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDirectorChange(null);
                    }}
                    aria-label="Clear director"
                    title="Clear director"
                  >
                    <i className="fas fa-times" />
                  </button>
                )}
                <i className="fas fa-chevron-down" />
              </div>
            </button>
            {isDirectorDropdownOpen && (
              <div className="filters__dropdown filters__dropdown--searchable">
                <div className="filters__dropdown-search">
                  <input
                    type="text"
                    className="filters__dropdown-search-input input-primary"
                    placeholder="Search directors..."
                    value={directorSearchQuery}
                    onChange={(e) => setDirectorSearchQuery(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    autoFocus
                  />
                </div>
                <button
                  type="button"
                  className={`filters__dropdown-option ${
                    selectedDirector === null
                      ? "filters__dropdown-option--selected"
                      : ""
                  }`}
                  onClick={() => {
                    onDirectorChange(null);
                    setIsDirectorDropdownOpen(false);
                    setDirectorSearchQuery("");
                  }}
                >
                  All Directors / Creators
                </button>
                {filteredDirectors.length > 0 ? (
                  filteredDirectors.map((director) => (
                    <button
                      key={director}
                      type="button"
                      className={`filters__dropdown-option ${
                        selectedDirector === director
                          ? "filters__dropdown-option--selected"
                          : ""
                      }`}
                      onClick={() => {
                        onDirectorChange(director);
                        setIsDirectorDropdownOpen(false);
                        setDirectorSearchQuery("");
                      }}
                    >
                      {director}
                    </button>
                  ))
                ) : (
                  <div className="filters__dropdown-empty">
                    No directors found
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Production Company Filter */}
      <div className="filters__group">
        <label className="filters__label">Production Company</label>
        <div
          className="filters__dropdown-container"
          ref={productionCompanyDropdownRef}
        >
          <button
            type="button"
            className="filters__dropdown-button"
            onClick={() =>
              setIsProductionCompanyDropdownOpen(
                !isProductionCompanyDropdownOpen
              )
            }
            aria-expanded={isProductionCompanyDropdownOpen}
            disabled={availableProductionCompanies.length === 0}
          >
            <span className="filters__dropdown-button-text">
              {selectedProductionCompany || "All Companies"}
            </span>
            <div className="filters__dropdown-button-actions">
              {selectedProductionCompany !== null && (
                <button
                  type="button"
                  className="filters__clear filters__clear--inline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onProductionCompanyChange(null);
                  }}
                  aria-label="Clear production company"
                  title="Clear production company"
                >
                  <i className="fas fa-times" />
                </button>
              )}
              <i className="fas fa-chevron-down" />
            </div>
          </button>
          {isProductionCompanyDropdownOpen &&
            availableProductionCompanies.length > 0 && (
              <div className="filters__dropdown filters__dropdown--searchable">
                <div className="filters__dropdown-search">
                  <input
                    type="text"
                    className="filters__dropdown-search-input input-primary"
                    placeholder="Search companies..."
                    value={productionCompanySearchQuery}
                    onChange={(e) => setProductionCompanySearchQuery(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    autoFocus
                  />
                </div>
                <button
                  type="button"
                  className={`filters__dropdown-option ${
                    selectedProductionCompany === null
                      ? "filters__dropdown-option--selected"
                      : ""
                  }`}
                  onClick={() => {
                    onProductionCompanyChange(null);
                    setIsProductionCompanyDropdownOpen(false);
                    setProductionCompanySearchQuery("");
                  }}
                >
                  All Companies
                </button>
                {filteredProductionCompanies.length > 0 ? (
                  filteredProductionCompanies.map((company) => (
                    <button
                      key={company}
                      type="button"
                      className={`filters__dropdown-option ${
                        selectedProductionCompany === company
                          ? "filters__dropdown-option--selected"
                          : ""
                      }`}
                      onClick={() => {
                        onProductionCompanyChange(company);
                        setIsProductionCompanyDropdownOpen(false);
                        setProductionCompanySearchQuery("");
                      }}
                    >
                      {company}
                    </button>
                  ))
                ) : (
                  <div className="filters__dropdown-empty">
                    No companies found
                  </div>
                )}
              </div>
            )}
        </div>
      </div>

      {/* Rating Filter */}
      <div className="filters__group">
        <label className="filters__label">Rating</label>
        <div className="filters__dropdown-container" ref={ratingDropdownRef}>
          <button
            type="button"
            className="filters__dropdown-button"
            onClick={() => setIsRatingDropdownOpen(!isRatingDropdownOpen)}
            aria-expanded={isRatingDropdownOpen}
          >
            <span className="filters__dropdown-button-text">
              {ratingFilter !== "all" && <i className="fas fa-star" />}
              <span>{getRatingLabel(ratingFilter)}</span>
            </span>
            <div className="filters__dropdown-button-actions">
              {ratingFilter !== "all" && (
                <button
                  type="button"
                  className="filters__clear filters__clear--inline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRatingChange("all");
                  }}
                  aria-label="Clear rating"
                  title="Clear rating"
          >
            <i className="fas fa-times" />
                </button>
              )}
              <i className="fas fa-chevron-down" />
            </div>
          </button>
          {isRatingDropdownOpen && (
            <div className="filters__dropdown">
              {(
                [
                  "all",
                  "1",
                  "2",
                  "3",
                  "4",
                  "5",
                  "6",
                  "7",
                  "8",
                  "9",
                  "10",
                ] as RatingFilter[]
              ).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  className={`filters__dropdown-option ${
                    ratingFilter === filter
                      ? "filters__dropdown-option--selected"
                      : ""
                  }`}
                  onClick={() => {
                    onRatingChange(filter);
                    setIsRatingDropdownOpen(false);
                  }}
                >
                  {filter !== "all" && <i className="fas fa-star" />}
                  <span>{getRatingLabel(filter)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Genre Filter */}
      {availableGenres.length > 0 && (
        <div className="filters__group">
          <label className="filters__label">Genre</label>
          <div className="filters__dropdown-container" ref={genreDropdownRef}>
            <button
              type="button"
              className="filters__dropdown-button"
              onClick={() => setIsGenreDropdownOpen(!isGenreDropdownOpen)}
              aria-expanded={isGenreDropdownOpen}
            >
              <span className="filters__dropdown-button-text">
                {selectedGenres.length === 0
                  ? "All Genres"
                  : selectedGenres.length === 1
                  ? availableGenres.find((g) => g.id === selectedGenres[0])?.name ||
                    "1 selected"
                  : `${selectedGenres.length} selected`}
              </span>
              <div className="filters__dropdown-button-actions">
                {selectedGenres.length > 0 && (
                  <button
                    type="button"
                    className="filters__clear filters__clear--inline"
                    onClick={(e) => {
                      e.stopPropagation();
                      onGenresChange([]);
                    }}
                    aria-label="Clear genres"
                    title="Clear genres"
                  >
                    <i className="fas fa-times" />
                  </button>
                )}
                <i className="fas fa-chevron-down" />
              </div>
            </button>
            {isGenreDropdownOpen && (
              <div className="filters__dropdown filters__dropdown--searchable">
                <div className="filters__dropdown-search">
                  <input
                    type="text"
                    className="filters__dropdown-search-input input-primary"
                    placeholder="Search genres..."
                    value={genreSearchQuery}
                    onChange={(e) => setGenreSearchQuery(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    autoFocus
                  />
                </div>
                {filteredGenres.length > 0 ? (
                  filteredGenres.map((genre) => (
                    <label
                      key={genre.id}
                      className="filters__dropdown-option filters__dropdown-option--checkbox"
                    >
                      <input
                        type="checkbox"
                        checked={selectedGenres.includes(genre.id)}
                        onChange={() => handleGenreToggle(genre.id)}
                      />
                      <span>{genre.name}</span>
                    </label>
                  ))
                ) : (
                  <div className="filters__dropdown-empty">No genres found</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Year Filter */}
      <div className="filters__group">
        <label className="filters__label">Year</label>
        <div className="filters__dropdown-container" ref={yearDropdownRef}>
          <button
            type="button"
            className="filters__dropdown-button"
            onClick={() => setIsYearDropdownOpen(!isYearDropdownOpen)}
            aria-expanded={isYearDropdownOpen}
          >
            <span className="filters__dropdown-button-text">
              {yearIntervals.length === 0
                ? "All Years"
                : yearIntervals.length === 1
                ? getYearLabel(yearIntervals[0])
                : `${yearIntervals.length} selected`}
            </span>
            <div className="filters__dropdown-button-actions">
              {yearIntervals.length > 0 && (
                <button
                  type="button"
                  className="filters__clear filters__clear--inline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onYearIntervalsChange([]);
                  }}
                  aria-label="Clear year filter"
                  title="Clear year filter"
                >
                  <i className="fas fa-times" />
                </button>
              )}
              <i className="fas fa-chevron-down" />
            </div>
          </button>
          {isYearDropdownOpen && (
            <div className="filters__dropdown">
              {(
                [
                  "before_1940",
                  "1940s",
                  "1950s",
                  "1960s",
                  "1970s",
                  "1980s",
                  "1990s",
                  "2000s",
                  "2010s",
                  "2020s",
                ] as YearInterval[]
              ).map((interval) => (
                <label
                  key={interval}
                  className="filters__dropdown-option filters__dropdown-option--checkbox"
                >
                  <input
                    type="checkbox"
                    checked={yearIntervals.includes(interval)}
                    onChange={() => handleYearToggle(interval)}
                  />
                  <span>{getYearLabel(interval)}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
