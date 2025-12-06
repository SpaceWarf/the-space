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
export type LengthInterval = "less_than_90" | "90_120" | "more_than_120";

/**
 * Download status filter
 */
export type DownloadStatusFilter = "all" | "fetching" | "downloaded" | "none";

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
  defaultSortOption = "added_date_desc",
}: FiltersProps) {
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
  const [isMediaTypeDropdownOpen, setIsMediaTypeDropdownOpen] = useState(false);
  const [isLengthDropdownOpen, setIsLengthDropdownOpen] = useState(false);
  const [isDownloadStatusDropdownOpen, setIsDownloadStatusDropdownOpen] = useState(false);
  const sortDropdownRef = useRef<HTMLDivElement>(null);
  const mediaTypeDropdownRef = useRef<HTMLDivElement>(null);
  const lengthDropdownRef = useRef<HTMLDivElement>(null);
  const downloadStatusDropdownRef = useRef<HTMLDivElement>(null);

  /**
   * Handles length interval toggle
   */
  const handleLengthToggle = (interval: LengthInterval) => {
    if (lengthIntervals.includes(interval)) {
      onLengthIntervalsChange(
        lengthIntervals.filter((i) => i !== interval)
      );
    } else {
      onLengthIntervalsChange([...lengthIntervals, interval]);
    }
  };

  /**
   * Gets length interval label
   */
  const getLengthLabel = (interval: LengthInterval): string => {
    switch (interval) {
      case "less_than_90":
        return "Less than 1h30";
      case "90_120":
        return "1h30-2h";
      case "more_than_120":
        return "More than 2h";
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
        return "All";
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
        return "All";
      case "fetching":
        return "Fetching";
      case "downloaded":
        return "Downloaded";
      case "none":
        return "Not Downloaded";
    }
  };

  /**
   * Checks if any filter is active (not at default state)
   */
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    sortOption !== defaultSortOption ||
    mediaTypeFilter !== "all" ||
    lengthIntervals.length > 0 ||
    downloadStatusFilter !== "all";

  /**
   * Resets all filters to default state
   */
  const handleResetFilters = () => {
    onSearchChange("");
    onSortChange(defaultSortOption);
    onMediaTypeChange("all");
    onLengthIntervalsChange([]);
    onDownloadStatusChange("all");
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
        <input
          id="search"
          type="text"
          className="filters__input input-primary"
          placeholder="Search by name..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />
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
            {getSortLabel(sortOption)}
            <i className="fas fa-chevron-down" />
          </button>
          {isSortDropdownOpen && (
            <div className="filters__dropdown">
              {([
                "title_asc",
                "title_desc",
                "release_date_desc",
                "release_date_asc",
                "rating_desc",
                "rating_asc",
                "added_date_desc",
                "added_date_asc",
              ] as SortOption[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`filters__dropdown-option ${
                    sortOption === option ? "filters__dropdown-option--selected" : ""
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
            {getMediaTypeLabel(mediaTypeFilter)}
            <i className="fas fa-chevron-down" />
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
            {lengthIntervals.length === 0
              ? "All Lengths"
              : lengthIntervals.length === 1
                ? getLengthLabel(lengthIntervals[0])
                : `${lengthIntervals.length} selected`}
            <i className="fas fa-chevron-down" />
          </button>
          {isLengthDropdownOpen && (
            <div className="filters__dropdown">
              {(["less_than_90", "90_120", "more_than_120"] as LengthInterval[]).map(
                (interval) => (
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
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* Download Status Filter */}
      <div className="filters__group">
        <label className="filters__label">Download Status</label>
        <div className="filters__dropdown-container" ref={downloadStatusDropdownRef}>
          <button
            type="button"
            className="filters__dropdown-button"
            onClick={() => setIsDownloadStatusDropdownOpen(!isDownloadStatusDropdownOpen)}
            aria-expanded={isDownloadStatusDropdownOpen}
          >
            {getDownloadStatusLabel(downloadStatusFilter)}
            <i className="fas fa-chevron-down" />
          </button>
          {isDownloadStatusDropdownOpen && (
            <div className="filters__dropdown">
              {(["all", "fetching", "downloaded", "none"] as DownloadStatusFilter[]).map(
                (filter) => (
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
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* Reset Button */}
      <div className="filters__reset">
          <button
            type="button"
            onClick={handleResetFilters}
            disabled={!hasActiveFilters}
            aria-label="Reset all filters"
            title="Reset all filters"
          >
            <i className="fas fa-times" />
          </button>
      </div>
    </div>
  );
}

