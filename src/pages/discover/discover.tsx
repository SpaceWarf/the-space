import { useContext, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { DataContext } from "../../contexts/DataContext";
import { readPersisted, writePersisted } from "../../hooks";
import {
  DEFAULT_DISCOVER_FILTERS,
  type DiscoverTab,
  DiscoverTabs,
  MoviesTab,
  RecentlyAddedTab,
  RecommendationsTab,
  TvTab,
} from "../../features/discover";
import {
  discoverFiltersToQueryString,
  parseDiscoverFiltersFromParams,
  writeDiscoverFiltersToParams,
} from "../../features/discover/utils/urlFilters";
import type {
  DiscoverFilters as DiscoverFiltersState,
  DiscoverFiltersUpdate,
} from "../../state/discover";
import { PageWrapper } from "../page-wrapper";
import "./discover.scss";

/**
 * Discover page.
 *
 * A tabbed browser for finding things to watch: Movies and TV Series (TMDB
 * discover), Recently Added (Jellyfin), and Letterboxd Recommendations. Each tab
 * renders its own filters and results.
 */
/**
 * The default Discover tab, shown when no (valid) tab param is present.
 */
const DEFAULT_DISCOVER_TAB: DiscoverTab = "movies";

/**
 * The Discover tabs that can be persisted via the URL `tab` query parameter.
 */
const VALID_DISCOVER_TABS: readonly DiscoverTab[] = [
  "movies",
  "tv",
  "recently-added",
  "recommendations",
];

export function Discover() {
  const { userData } = useContext(DataContext);
  const hasUsername = Boolean(userData?.letterboxdUsername?.trim());

  const [searchParams, setSearchParams] = useSearchParams();

  /**
   * Resolves the active tab from the URL `tab` query parameter, falling back to
   * the default when the value is missing/invalid. The recommendations tab
   * requires a connected Letterboxd username; otherwise it falls back too.
   * @returns The tab to display
   */
  const getTabFromUrl = (): DiscoverTab => {
    const tabParam = searchParams.get("tab");
    if (
      tabParam !== null &&
      VALID_DISCOVER_TABS.includes(tabParam as DiscoverTab)
    ) {
      const tab = tabParam as DiscoverTab;
      if (tab === "recommendations" && !hasUsername) {
        return DEFAULT_DISCOVER_TAB;
      }
      return tab;
    }
    return DEFAULT_DISCOVER_TAB;
  };

  const [activeTab, setActiveTab] = useState<DiscoverTab>(getTabFromUrl);

  // The tab active at mount, computed once for the filter-state initializers
  // below: a shared link or reload lands on the tab the URL names, and that
  // tab's filters seed from the URL's filter params.
  const mountTab = getTabFromUrl();

  // Sync the active tab when the URL changes (e.g. browser back/forward).
  useEffect(() => {
    const tabFromUrl = getTabFromUrl();
    if (tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, hasUsername]);

  // Independent filter state per filtered tab (movie and tv genre ids come from
  // different TMDB genre lists, so they cannot be shared). The tab active at
  // mount seeds its filters from the URL; the others start from defaults and
  // pick up URL state through the sync effect when they become active. The
  // sort choice for the Movies/TV tabs is persisted to localStorage; the URL
  // does not carry sort.
  const [movieFilters, setMovieFilters] = useState<DiscoverFiltersState>(() => ({
    ...DEFAULT_DISCOVER_FILTERS,
    sortBy: readPersisted(
      "space.discover.movies.sort",
      DEFAULT_DISCOVER_FILTERS.sortBy
    ),
    ...(mountTab === "movies"
      ? parseDiscoverFiltersFromParams(searchParams)
      : {}),
  }));
  const [tvFilters, setTvFilters] = useState<DiscoverFiltersState>(() => ({
    ...DEFAULT_DISCOVER_FILTERS,
    sortBy: readPersisted(
      "space.discover.tv.sort",
      DEFAULT_DISCOVER_FILTERS.sortBy
    ),
    ...(mountTab === "tv" ? parseDiscoverFiltersFromParams(searchParams) : {}),
  }));
  const [recommendationFilters, setRecommendationFilters] =
    useState<DiscoverFiltersState>(() => ({
      ...DEFAULT_DISCOVER_FILTERS,
      ...(mountTab === "recommendations"
        ? parseDiscoverFiltersFromParams(searchParams)
        : {}),
    }));
  const [recentlyAddedFilters, setRecentlyAddedFilters] =
    useState<DiscoverFiltersState>(() => ({
      ...DEFAULT_DISCOVER_FILTERS,
      ...(mountTab === "recently-added"
        ? parseDiscoverFiltersFromParams(searchParams)
        : {}),
    }));

  /**
   * The filter-state setter for a tab. The URL-sync effect routes
   * URL-carried filters to the tab the URL names, not to whatever tab
   * happens to be active in state yet.
   * @param tab - The tab whose setter to return
   * @returns The setter for that tab's filter state
   */
  const setterForTab = (
    tab: DiscoverTab
  ): ((update: DiscoverFiltersUpdate) => void) => {
    switch (tab) {
      case "movies":
        return setMovieFilters;
      case "tv":
        return setTvFilters;
      case "recently-added":
        return setRecentlyAddedFilters;
      case "recommendations":
        return setRecommendationFilters;
    }
  };

  // Keep filter state in sync with URL changes that did not originate from the
  // writer effect below — Back/Forward navigation and shared links. The first
  // run is skipped: the useState initializers above already read the mount-time
  // URL. The setter is equality-guarded so values that already match the URL
  // bail out instead of ping-ponging with the URL-writing effect.
  const lastSerializedParamsRef = useRef<string>(searchParams.toString());
  useEffect(() => {
    const serialized = searchParams.toString();
    if (lastSerializedParamsRef.current === serialized) {
      return;
    }
    lastSerializedParamsRef.current = serialized;

    const parsed = parseDiscoverFiltersFromParams(searchParams);
    const nextQuery = discoverFiltersToQueryString(parsed);
    const targetSetter = setterForTab(getTabFromUrl());
    targetSetter((previous) =>
      discoverFiltersToQueryString(previous) === nextQuery
        ? previous
        : { ...previous, ...parsed }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, hasUsername]);

  // The active tab's filters: the writer effect persists these to the URL, and
  // the sync effect routes URL-carried filters back into this tab's state.
  const activeFilters: DiscoverFiltersState =
    activeTab === "movies"
      ? movieFilters
      : activeTab === "tv"
      ? tvFilters
      : activeTab === "recently-added"
      ? recentlyAddedFilters
      : recommendationFilters;

  // Persist the view state to the URL: the active tab (omitting the default
  // tab's param) plus the active tab's filters. Merges into the existing
  // params so foreign params survive. One functional update per commit avoids
  // two same-tick writes clobbering each other.
  useEffect(() => {
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      if (activeTab === DEFAULT_DISCOVER_TAB) {
        params.delete("tab");
      } else {
        params.set("tab", activeTab);
      }
      writeDiscoverFiltersToParams(params, activeFilters);
      return params;
    }, { replace: true });
  }, [activeTab, activeFilters, setSearchParams]);

  // Persist the Movies/TV sort choice whenever it changes.
  useEffect(() => {
    writePersisted("space.discover.movies.sort", movieFilters.sortBy);
  }, [movieFilters.sortBy]);

  useEffect(() => {
    writePersisted("space.discover.tv.sort", tvFilters.sortBy);
  }, [tvFilters.sortBy]);

  /**
   * Renders the content for the active tab.
   * @returns The active tab's content
   */
  const renderActiveTab = (): React.ReactNode => {
    switch (activeTab) {
      case "movies":
        return (
          <MoviesTab filters={movieFilters} onFiltersChange={setMovieFilters} />
        );
      case "tv":
        return <TvTab filters={tvFilters} onFiltersChange={setTvFilters} />;
      case "recently-added":
        return (
          <RecentlyAddedTab
            filters={recentlyAddedFilters}
            onFiltersChange={setRecentlyAddedFilters}
          />
        );
      case "recommendations":
        return (
          <RecommendationsTab
            filters={recommendationFilters}
            onFiltersChange={setRecommendationFilters}
          />
        );
    }
  };

  return (
    <PageWrapper>
      <div className="discover">
        <div className="discover-header">
          <div className="discover-header__heading">
            <h1 className="discover-header__title">Discover</h1>
          </div>
        </div>

        <DiscoverTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          hasUsername={hasUsername}
        />

        {renderActiveTab()}
      </div>
    </PageWrapper>
  );
}
