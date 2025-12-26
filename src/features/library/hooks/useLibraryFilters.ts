import { useContext, useMemo } from "react";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
} from "../../../components/filters";
import { DataContext } from "../../../contexts/DataContext";
import type { Item } from "../../../state/item";

/**
 * Hook for filtering and sorting library items
 */
export function useLibraryFilters(
  items: Item[],
  searchQuery: string,
  sortOption: SortOption,
  mediaTypeFilter: MediaTypeFilter,
  lengthIntervals: LengthInterval[],
  downloadStatusFilter: DownloadStatusFilter,
  selectedDirector: string | null,
  selectedProductionCompany: string | null,
  selectedProductionCountry: string | null,
  ratingFilter: RatingFilter,
  selectedGenres: number[],
  yearIntervals: YearInterval[]
) {
  const { radarrMovies, sonarrSeries } = useContext(DataContext);
  /**
   * Filters and sorts items
   */
  const filteredAndSortedItems = useMemo(() => {
    let filtered = [...items];

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((item) =>
        item.title.toLowerCase().includes(query)
      );
    }

    // Media type filter
    if (mediaTypeFilter !== "all") {
      filtered = filtered.filter((item) => item.mediaType === mediaTypeFilter);
    }

    // Length filter
    if (lengthIntervals.length > 0) {
      filtered = filtered.filter((item) => {
        const runtime =
          item.mediaType === "movie" ? item.runtime : item.episodeRunTime?.[0];
        if (!runtime) {
          return false;
        }

        return lengthIntervals.some((interval) => {
          switch (interval) {
            case "less_than_60":
              return runtime < 60;
            case "60_90":
              return runtime >= 60 && runtime < 90;
            case "90_120":
              return runtime >= 90 && runtime <= 120;
            case "more_than_120":
              return runtime > 120;
            default:
              return false;
          }
        });
      });
    }

    // Download status filter
    if (downloadStatusFilter !== "all") {
      filtered = filtered.filter((item) => {
        if (item.mediaType === "movie") {
          const radarrMovie = radarrMovies.find(
            (movie) => movie.tmdbId === item.tmdbId
          );
          if (downloadStatusFilter === "none") {
            return !radarrMovie;
          }
          if (!radarrMovie) {
            return false;
          }
          if (downloadStatusFilter === "downloaded") {
            return radarrMovie.statistics.movieFileCount > 0;
          }
          if (downloadStatusFilter === "fetching") {
            return radarrMovie.statistics.movieFileCount === 0;
          }
        } else if (item.mediaType === "tv") {
          const sonarrSeriesItem = sonarrSeries.find(
            (series) => series.tmdbId === item.tmdbId
          );
          if (downloadStatusFilter === "none") {
            return !sonarrSeriesItem;
          }
          if (!sonarrSeriesItem) {
            return false;
          }
          if (downloadStatusFilter === "downloaded") {
            return sonarrSeriesItem.statistics.episodeFileCount > 0;
          }
          if (downloadStatusFilter === "fetching") {
            return sonarrSeriesItem.statistics.episodeFileCount === 0;
          }
        }
        return false;
      });
    }

    // Director/Creator filter
    if (selectedDirector !== null) {
      filtered = filtered.filter((item) => {
        if (item.mediaType === "movie" && item.director) {
          return item.director === selectedDirector;
        } else if (item.mediaType === "tv" && item.creator) {
          return item.creator === selectedDirector;
        }
        return false;
      });
    }

    // Production company filter
    if (selectedProductionCompany !== null) {
      filtered = filtered.filter((item) => {
        if (item.productionCompany) {
          return item.productionCompany === selectedProductionCompany;
        }
        return false;
      });
    }

    // Production country filter
    if (selectedProductionCountry) {
      const selectedCountry = selectedProductionCountry.trim();
      if (selectedCountry) {
        filtered = filtered.filter((item) => {
          if (
            !item.productionCountries ||
            !Array.isArray(item.productionCountries)
          ) {
            return false;
          }
          return item.productionCountries.some((country: unknown) => {
            if (!country) {
              return false;
            }
            // Handle object format {name: string, iso_3166_1: string}
            if (
              typeof country === "object" &&
              country !== null &&
              "name" in country
            ) {
              const countryObj = country as { name?: unknown };
              if (typeof countryObj.name === "string") {
                return countryObj.name.trim() === selectedCountry;
              }
              return false;
            }
            // Handle string format (fallback)
            if (typeof country === "string") {
              return country.trim() === selectedCountry;
            }
            return false;
          });
        });
      }
    }

    // Rating filter
    if (ratingFilter !== "all") {
      const minRating = parseFloat(ratingFilter);
      filtered = filtered.filter((item) => {
        if (item.voteAverage !== null && item.voteAverage !== undefined) {
          return item.voteAverage >= minRating;
        }
        return false;
      });
    }

    // Genre filter
    if (selectedGenres.length > 0) {
      filtered = filtered.filter((item) => {
        if (!item.genres || item.genres.length === 0) {
          return false;
        }
        // Item must have at least one of the selected genres
        return selectedGenres.some((genreId) =>
          item.genres.some((genre) => genre.id === genreId)
        );
      });
    }

    // Year filter
    if (yearIntervals.length > 0) {
      filtered = filtered.filter((item) => {
        if (!item.releaseDate) {
          return false;
        }
        const releaseYear = new Date(item.releaseDate).getFullYear();

        return yearIntervals.some((interval) => {
          switch (interval) {
            case "before_1940":
              return releaseYear < 1940;
            case "1940s":
              return releaseYear >= 1940 && releaseYear < 1950;
            case "1950s":
              return releaseYear >= 1950 && releaseYear < 1960;
            case "1960s":
              return releaseYear >= 1960 && releaseYear < 1970;
            case "1970s":
              return releaseYear >= 1970 && releaseYear < 1980;
            case "1980s":
              return releaseYear >= 1980 && releaseYear < 1990;
            case "1990s":
              return releaseYear >= 1990 && releaseYear < 2000;
            case "2000s":
              return releaseYear >= 2000 && releaseYear < 2010;
            case "2010s":
              return releaseYear >= 2010 && releaseYear < 2020;
            case "2020s":
              return releaseYear >= 2020 && releaseYear < 2030;
            default:
              return false;
          }
        });
      });
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sortOption) {
        case "title_asc":
          return a.title.localeCompare(b.title);
        case "title_desc":
          return b.title.localeCompare(a.title);
        case "release_date_asc":
          return (
            new Date(a.releaseDate || 0).getTime() -
            new Date(b.releaseDate || 0).getTime()
          );
        case "release_date_desc":
          return (
            new Date(b.releaseDate || 0).getTime() -
            new Date(a.releaseDate || 0).getTime()
          );
        case "rating_asc":
          return (a.voteAverage || 0) - (b.voteAverage || 0);
        case "rating_desc":
          return (b.voteAverage || 0) - (a.voteAverage || 0);
        case "added_date_asc":
          return a.createdAt.getTime() - b.createdAt.getTime();
        case "added_date_desc":
          return b.createdAt.getTime() - a.createdAt.getTime();
        default:
          return 0;
      }
    });

    return filtered;
  }, [
    items,
    searchQuery,
    sortOption,
    mediaTypeFilter,
    lengthIntervals,
    downloadStatusFilter,
    selectedDirector,
    selectedProductionCompany,
    selectedProductionCountry,
    ratingFilter,
    selectedGenres,
    yearIntervals,
    radarrMovies,
    sonarrSeries,
  ]);

  return filteredAndSortedItems;
}
