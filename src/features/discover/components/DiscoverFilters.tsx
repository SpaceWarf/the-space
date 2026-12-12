import { useCallback, useEffect, useState } from "react";
import { Dropdown } from "../../../components/filters/Dropdown";
import { GenreFilter } from "../../../components/filters/GenreFilter";
import { LengthFilter } from "../../../components/filters/LengthFilter";
import { RatingFilter as RatingFilterComponent } from "../../../components/filters/RatingFilter";
import { YearFilter } from "../../../components/filters/YearFilter";
import { hasAnyActiveFilter } from "../../../components/filters/activeFilters";
import { TmdbService } from "../../../services/tmdb";
import type {
  DiscoverFilters as DiscoverFiltersState,
  DiscoverFiltersUpdate,
  DiscoverTag,
} from "../../../state/discover";
import type { TmdbGenre } from "../../../state/tmdb";
import { TagSearchFilter } from "./TagSearchFilter";
import { DEFAULT_DISCOVER_FILTERS, LANGUAGE_OPTIONS } from "../constants";
// The shared filter sub-components rely on these styles, which are normally
// pulled in by the Filters wrapper. Import them here so the Discover route
// chunk includes them even when Library has not been visited yet.
import "../../../components/filters/filters.scss";
import "../styles/discover-filters.scss";

/**
 * Identifies which discover-specific dropdown is currently open. The shared
 * Year/Rating/Length filters manage their own open state internally.
 */
type OpenDropdown = "language" | null;

/**
 * Props for the DiscoverFilters component.
 */
interface DiscoverFiltersProps {
  /** The current filter state */
  filters: DiscoverFiltersState;
  /** Applies the next filter state (value or functional update) on change */
  onChange: (update: DiscoverFiltersUpdate) => void;
  /** The available TMDB movie genres */
  genres: TmdbGenre[];
  /** Whether the genre list is still loading */
  genresLoading: boolean;
  /** Whether to show the Length control (defaults to true) */
  showLength?: boolean;
  /** Whether to show the keyword/cast search controls (defaults to true) */
  showSearch?: boolean;
  /** Whether to show the Language control (defaults to true) */
  showLanguage?: boolean;
}

/**
 * Whether the current filters differ from the defaults, using the shared
 * definition of filter activity (see hasAnyActiveFilter). Sort is a separate
 * toolbar control and is not part of the filter panel, so it is excluded.
 * @param filters - The current filter state
 * @returns True if any filter is active
 */
function hasActiveFilters(filters: DiscoverFiltersState): boolean {
  return hasAnyActiveFilter([
    filters.genreIds,
    filters.decade,
    filters.year,
    filters.ratingFilter,
    filters.lengthIntervals,
    filters.originalLanguage,
    filters.cast,
  ]);
}

/**
 * Discover filter card. Matches the app's collapsible Filters layout and reuses
 * the shared Genre, Year, Rating, and Length filter components.
 */
export function DiscoverFilters({
  filters,
  onChange,
  genres,
  genresLoading,
  showLength = true,
  showSearch = true,
  showLanguage = true,
}: DiscoverFiltersProps) {
  const getInitialExpandedState = (): boolean => {
    if (typeof window === "undefined") {
      return true;
    }
    return window.innerWidth > 768;
  };

  const [isExpanded, setIsExpanded] = useState<boolean>(
    getInitialExpandedState
  );
  const [openDropdown, setOpenDropdown] = useState<OpenDropdown>(null);

  // A stable search function for the Actor filter: an inline arrow would get a
  // new identity every render, re-running TagSearchFilter's debounced-fetch
  // effect (and cancelling the pending request) on every unrelated re-render.
  const searchActors = useCallback(async (query: string): Promise<DiscoverTag[]> => {
    const found = await TmdbService.searchPeople(query);
    return found.map((person) => ({
      id: person.id,
      name: person.name,
    }));
  }, []);

  useEffect(() => {
    const handleResize = (): void => {
      if (window.innerWidth > 768 && !isExpanded) {
        setIsExpanded(true);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [isExpanded]);

  /**
   * Toggles a single discover-specific dropdown open/closed.
   * @param key - The dropdown to toggle
   */
  const toggleDropdown = (key: Exclude<OpenDropdown, null>): void => {
    setOpenDropdown((previous) => (previous === key ? null : key));
  };

  const filtersActive = hasActiveFilters(filters);

  const languageLabel =
    LANGUAGE_OPTIONS.find(
      (option) => option.value === filters.originalLanguage
    )?.label ?? "Any language";

  return (
    <div
      className={`discover-filters ${
        !isExpanded ? "discover-filters--collapsed" : ""
      }`}
    >
      <div
        className={`discover-filters__header ${
          isExpanded ? "discover-filters__header--expanded" : ""
        }`}
      >
        <div
          className="discover-filters__header-content"
          onClick={() => setIsExpanded(!isExpanded)}
          role="button"
          tabIndex={0}
          aria-expanded={isExpanded}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setIsExpanded(!isExpanded);
            }
          }}
        >
          <div className="discover-filters__title-group">
            <i
              className="fas fa-filter discover-filters__icon"
              aria-hidden="true"
            />
            <h2 className="discover-filters__title">Filters</h2>
          </div>
          <button
            type="button"
            className="discover-filters__reset"
            onClick={(event) => {
              event.stopPropagation();
              // Sort is a separate toolbar control, so preserve it on reset.
              onChange({ ...DEFAULT_DISCOVER_FILTERS, sortBy: filters.sortBy });
            }}
            aria-label="Reset all filters"
            title="Reset all filters"
            style={{
              visibility: filtersActive ? "visible" : "hidden",
              opacity: filtersActive ? 1 : 0,
              pointerEvents: filtersActive ? "auto" : "none",
            }}
          >
            <i className="fas fa-times" aria-hidden="true" />
          </button>
          <i
            className={`fas fa-chevron-down discover-filters__arrow ${
              isExpanded ? "discover-filters__arrow--expanded" : ""
            }`}
            aria-hidden="true"
          />
        </div>
      </div>

      {isExpanded && (
        <div className="discover-filters__content">
          <div className="filters">
            <GenreFilter
              availableGenres={genresLoading ? [] : genres}
              selectedGenres={filters.genreIds}
              onGenresChange={(genreIds) => onChange({ ...filters, genreIds })}
            />

            {/* YearFilter notifies both callbacks in one click when the decade
                changes; functional updates keep the two composed changes from
                clobbering each other via stale props under React batching. */}
            <YearFilter
              decade={filters.decade}
              onDecadeChange={(decade) =>
                onChange((previous) => ({ ...previous, decade, year: null }))
              }
              year={filters.year}
              onYearChange={(year) =>
                onChange((previous) => ({ ...previous, year }))
              }
            />

            <RatingFilterComponent
              ratingFilter={filters.ratingFilter}
              onRatingChange={(ratingFilter) =>
                onChange({ ...filters, ratingFilter })
              }
            />

            {showLength && (
              <LengthFilter
                lengthIntervals={filters.lengthIntervals}
                onLengthIntervalsChange={(lengthIntervals) =>
                  onChange({ ...filters, lengthIntervals })
                }
              />
            )}

            {showLanguage && (
              <Dropdown
                label="Language"
                displayText={languageLabel}
                isOpen={openDropdown === "language"}
                onToggle={() => toggleDropdown("language")}
                showClear={filters.originalLanguage !== null}
                onClear={() =>
                  onChange({ ...filters, originalLanguage: null })
                }
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    className={`filters__dropdown-option ${
                      filters.originalLanguage === option.value
                        ? "filters__dropdown-option--selected"
                        : ""
                    }`}
                    onClick={() => {
                      onChange({ ...filters, originalLanguage: option.value });
                      setOpenDropdown(null);
                    }}
                  >
                    <span>{option.label}</span>
                  </button>
                ))}
              </Dropdown>
            )}

            {showSearch && (
              <TagSearchFilter
                label="Actor"
                placeholder="Search actors..."
                selected={filters.cast}
                onChange={(cast) => onChange({ ...filters, cast })}
                search={searchActors}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
