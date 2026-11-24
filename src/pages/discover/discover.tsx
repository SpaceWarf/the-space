import { useContext, useEffect, useState } from "react";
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
import type { DiscoverFilters as DiscoverFiltersState } from "../../state/discover";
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

  // Sync the active tab when the URL changes (e.g. browser back/forward).
  useEffect(() => {
    const tabFromUrl = getTabFromUrl();
    if (tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, hasUsername]);

  // Persist the active tab to the URL (omitting the default tab's param).
  useEffect(() => {
    const currentTab = searchParams.get("tab");
    const expectedTab =
      activeTab === DEFAULT_DISCOVER_TAB ? null : activeTab;
    if (currentTab !== expectedTab) {
      const params = new URLSearchParams(searchParams);
      if (activeTab === DEFAULT_DISCOVER_TAB) {
        params.delete("tab");
      } else {
        params.set("tab", activeTab);
      }
      setSearchParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Independent filter state per filtered tab (movie and tv genre ids come from
  // different TMDB genre lists, so they cannot be shared). The sort choice for
  // the Movies/TV tabs is persisted to localStorage; other filters reset.
  const [movieFilters, setMovieFilters] = useState<DiscoverFiltersState>(() => ({
    ...DEFAULT_DISCOVER_FILTERS,
    sortBy: readPersisted(
      "space.discover.movies.sort",
      DEFAULT_DISCOVER_FILTERS.sortBy
    ),
  }));
  const [tvFilters, setTvFilters] = useState<DiscoverFiltersState>(() => ({
    ...DEFAULT_DISCOVER_FILTERS,
    sortBy: readPersisted(
      "space.discover.tv.sort",
      DEFAULT_DISCOVER_FILTERS.sortBy
    ),
  }));
  const [recommendationFilters, setRecommendationFilters] =
    useState<DiscoverFiltersState>(DEFAULT_DISCOVER_FILTERS);
  const [recentlyAddedFilters, setRecentlyAddedFilters] =
    useState<DiscoverFiltersState>(DEFAULT_DISCOVER_FILTERS);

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
