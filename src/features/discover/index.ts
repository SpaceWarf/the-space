// Components
export { DiscoverFilters } from "./components/DiscoverFilters";
export { DiscoverResults } from "./components/DiscoverResults";
export { DiscoverTabs, type DiscoverTab } from "./components/DiscoverTabs";
export { MoviesTab } from "./components/MoviesTab";
export { TvTab } from "./components/TvTab";
export { RecentlyAddedTab } from "./components/RecentlyAddedTab";
export { RecommendationsTab } from "./components/RecommendationsTab";

// Hooks
export { useAddToLibrary } from "./hooks/useAddToLibrary";
export { useDiscover } from "./hooks/useDiscover";
export { useInfiniteScroll } from "./hooks/useInfiniteScroll";
export { useLetterboxdRecommendations } from "./hooks/useLetterboxdRecommendations";
export { useLibraryTmdbIds } from "./hooks/useLibraryTmdbIds";
export { useGenres, useMovieGenres } from "./hooks/useMovieGenres";
export { useJellyfinRecentlyAdded } from "./hooks/useJellyfinRecentlyAdded";
export { useRecentlyAdded } from "./hooks/useRecentlyAdded";

// Utils
export { matchesDiscoverFilters } from "./utils/clientFilter";

// Constants
export { DEFAULT_DISCOVER_FILTERS } from "./constants";
