import { useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { DataContext } from "../../../contexts/DataContext";
import type {
  DownloadStatusFilter,
  LengthInterval,
  MediaTypeFilter,
  RatingFilter,
  SortOption,
  YearInterval,
} from "../../../components/filters";
import type { Item } from "../../../state/item";

/**
 * Hook for managing filter state and logic in ListDetail
 */
export function useListDetailFilters(listItems: Item[]) {
  const [searchParams] = useSearchParams();
  const { radarrMovies, sonarrSeries } = useContext(DataContext);

  // Filter and sort state - initialize from URL params
  const [searchQuery, setSearchQuery] = useState(
    searchParams.get("search") || ""
  );
  const [sortOption, setSortOption] = useState<SortOption>(
    (searchParams.get("sort") as SortOption) || "title_asc"
  );
  const [mediaTypeFilter, setMediaTypeFilter] = useState<MediaTypeFilter>(
    (searchParams.get("mediaType") as MediaTypeFilter) || "all"
  );
  const [lengthIntervals, setLengthIntervals] = useState<LengthInterval[]>(
    () => {
      const lengthParam = searchParams.get("length");
      if (lengthParam) {
        return lengthParam
          .split(",")
          .filter((v): v is LengthInterval =>
            ["less_than_60", "60_90", "90_120", "more_than_120"].includes(v)
          );
      }
      return [];
    }
  );
  const [downloadStatusFilter, setDownloadStatusFilter] =
    useState<DownloadStatusFilter>(
      (searchParams.get("downloadStatus") as DownloadStatusFilter) || "all"
    );
  const [selectedDirector, setSelectedDirector] = useState<string | null>(
    () => {
      const directorParam = searchParams.get("director");
      return directorParam || null;
    }
  );
  const [selectedProductionCompany, setSelectedProductionCompany] = useState<
    string | null
  >(() => {
    const companyParam = searchParams.get("productionCompany");
    return companyParam || null;
  });
  const [selectedProductionCountry, setSelectedProductionCountry] = useState<
    string | null
  >(() => {
    const countryParam = searchParams.get("productionCountry");
    return countryParam || null;
  });
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>(
    (searchParams.get("rating") as RatingFilter) || "all"
  );
  const [selectedGenres, setSelectedGenres] = useState<number[]>(() => {
    const genresParam = searchParams.get("genres");
    if (genresParam) {
      return genresParam.split(",").map(Number);
    }
    return [];
  });
  const [yearIntervals, setYearIntervals] = useState<YearInterval[]>(() => {
    const yearParam = searchParams.get("years");
    if (yearParam) {
      return yearParam
        .split(",")
        .filter((v): v is YearInterval =>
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
          ].includes(v)
        );
    }
    return [];
  });

  /**
   * Gets available directors from list items
   */
  const availableDirectors = useMemo(() => {
    const directorsAndCreators = listItems
      .map((item) => {
        if (item.mediaType === "movie" && item.director) {
          return item.director;
        } else if (item.mediaType === "tv" && item.creator) {
          return item.creator;
        }
        return null;
      })
      .filter((name): name is string => name !== undefined && name !== null);
    return Array.from(new Set(directorsAndCreators)).sort();
  }, [listItems]);

  /**
   * Gets available production companies from list items
   */
  const availableProductionCompanies = useMemo(() => {
    const companies = listItems
      .filter((item) => item.productionCompany)
      .map((item) => item.productionCompany as string)
      .filter(
        (company): company is string =>
          company !== undefined && company !== null
      );
    return Array.from(new Set(companies)).sort();
  }, [listItems]);

  /**
   * Gets available production countries from list items
   */
  const availableProductionCountries = useMemo(() => {
    const countries = listItems
      .filter((item) => item.productionCountries && item.productionCountries.length > 0)
      .flatMap((item) =>
        item.productionCountries?.map((country) => country.name) || []
      )
      .filter((country): country is string => country !== undefined && country !== null);
    return Array.from(new Set(countries)).sort();
  }, [listItems]);

  /**
   * Gets available genres from list items
   */
  const availableGenres = useMemo(() => {
    const genreMap = new Map<number, string>();
    listItems.forEach((item) => {
      item.genres?.forEach((genre) => {
        if (!genreMap.has(genre.id)) {
          genreMap.set(genre.id, genre.name);
        }
      });
    });
    return Array.from(genreMap.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [listItems]);

  /**
   * Filters and sorts list items
   */
  const filteredAndSortedItems = useMemo(() => {
    let filtered = [...listItems];

    // Search filter
    if (searchQuery.trim() !== "") {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(query) ||
          item.overview?.toLowerCase().includes(query)
      );
    }

    // Media type filter
    if (mediaTypeFilter !== "all") {
      filtered = filtered.filter((item) => item.mediaType === mediaTypeFilter);
    }

    // Director filter
    if (selectedDirector) {
      filtered = filtered.filter((item) => {
        if (item.mediaType === "movie") {
          return item.director === selectedDirector;
        } else {
          return item.creator === selectedDirector;
        }
      });
    }

    // Production company filter
    if (selectedProductionCompany) {
      filtered = filtered.filter(
        (item) => item.productionCompany === selectedProductionCompany
      );
    }

    // Production country filter
    if (selectedProductionCountry !== null && selectedProductionCountry.trim() !== "") {
      const selectedCountry = selectedProductionCountry.trim();
      filtered = filtered.filter((item) => {
        if (item.productionCountries && Array.isArray(item.productionCountries) && item.productionCountries.length > 0) {
          return item.productionCountries.some(
            (country) => 
              country && 
              typeof country === "object" && 
              country.name && 
              typeof country.name === "string" &&
              country.name.trim() === selectedCountry
          );
        }
        return false;
      });
    }

    // Rating filter
    if (ratingFilter !== "all") {
      const minRating = Number(ratingFilter);
      filtered = filtered.filter(
        (item) => item.voteAverage && item.voteAverage >= minRating
      );
    }

    // Genre filter
    if (selectedGenres.length > 0) {
      filtered = filtered.filter((item) => {
        if (!item.genres || item.genres.length === 0) {
          return false;
        }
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
        const year = new Date(item.releaseDate).getFullYear();
        return yearIntervals.some((interval) => {
          switch (interval) {
            case "before_1940":
              return year < 1940;
            case "1940s":
              return year >= 1940 && year < 1950;
            case "1950s":
              return year >= 1950 && year < 1960;
            case "1960s":
              return year >= 1960 && year < 1970;
            case "1970s":
              return year >= 1970 && year < 1980;
            case "1980s":
              return year >= 1980 && year < 1990;
            case "1990s":
              return year >= 1990 && year < 2000;
            case "2000s":
              return year >= 2000 && year < 2010;
            case "2010s":
              return year >= 2010 && year < 2020;
            case "2020s":
              return year >= 2020;
            default:
              return false;
          }
        });
      });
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
          return (
            new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime()
          );
        case "added_date_desc":
          return (
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime()
          );
        default:
          return 0;
      }
    });

    return filtered;
  }, [
    listItems,
    searchQuery,
    mediaTypeFilter,
    selectedDirector,
    selectedProductionCompany,
    selectedProductionCountry,
    ratingFilter,
    selectedGenres,
    yearIntervals,
    lengthIntervals,
    downloadStatusFilter,
    sortOption,
    radarrMovies,
    sonarrSeries,
  ]);

  /**
   * Updates URL params when filters change
   */
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchQuery) params.set("search", searchQuery);
    // title_asc is the default, so only set sort param if it's different
    if (sortOption !== "title_asc") params.set("sort", sortOption);
    if (mediaTypeFilter !== "all") params.set("mediaType", mediaTypeFilter);
    if (lengthIntervals.length > 0)
      params.set("length", lengthIntervals.join(","));
    if (downloadStatusFilter !== "all")
      params.set("downloadStatus", downloadStatusFilter);
    if (selectedDirector) params.set("director", selectedDirector);
    if (selectedProductionCompany)
      params.set("productionCompany", selectedProductionCompany);
    if (selectedProductionCountry)
      params.set("productionCountry", selectedProductionCountry);
    if (ratingFilter !== "all") params.set("rating", ratingFilter);
    if (selectedGenres.length > 0)
      params.set("genres", selectedGenres.join(","));
    if (yearIntervals.length > 0)
      params.set("years", yearIntervals.join(","));

    const newUrl = params.toString()
      ? `${window.location.pathname}?${params.toString()}`
      : window.location.pathname;
    window.history.replaceState({}, "", newUrl);
  }, [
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
  ]);

  return {
    // State
    searchQuery,
    setSearchQuery,
    sortOption,
    setSortOption,
    mediaTypeFilter,
    setMediaTypeFilter,
    lengthIntervals,
    setLengthIntervals,
    downloadStatusFilter,
    setDownloadStatusFilter,
    selectedDirector,
    setSelectedDirector,
    selectedProductionCompany,
    setSelectedProductionCompany,
    selectedProductionCountry,
    setSelectedProductionCountry,
    availableProductionCountries,
    ratingFilter,
    setRatingFilter,
    selectedGenres,
    setSelectedGenres,
    yearIntervals,
    setYearIntervals,
    // Computed
    availableDirectors,
    availableProductionCompanies,
    availableGenres,
    filteredAndSortedItems,
  };
}

