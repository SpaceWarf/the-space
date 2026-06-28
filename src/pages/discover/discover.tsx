import { useContext, useState } from "react";
import { DataContext } from "../../contexts/DataContext";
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
 * discover), Recently Added (Plex), and Letterboxd Recommendations. Each tab
 * renders its own filters and results.
 */
export function Discover() {
  const { userData } = useContext(DataContext);
  const hasUsername = Boolean(userData?.letterboxdUsername?.trim());

  const [activeTab, setActiveTab] = useState<DiscoverTab>("movies");

  // Independent filter state per filtered tab (movie and tv genre ids come from
  // different TMDB genre lists, so they cannot be shared).
  const [movieFilters, setMovieFilters] = useState<DiscoverFiltersState>(
    DEFAULT_DISCOVER_FILTERS
  );
  const [tvFilters, setTvFilters] = useState<DiscoverFiltersState>(
    DEFAULT_DISCOVER_FILTERS
  );
  const [recommendationFilters, setRecommendationFilters] =
    useState<DiscoverFiltersState>(DEFAULT_DISCOVER_FILTERS);
  const [recentlyAddedFilters, setRecentlyAddedFilters] =
    useState<DiscoverFiltersState>(DEFAULT_DISCOVER_FILTERS);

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
            <h1 className="discover-header__title">
              Discover
              <span className="discover-header__beta">Beta</span>
            </h1>
            <p className="discover-header__subtitle">Find something to watch</p>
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
