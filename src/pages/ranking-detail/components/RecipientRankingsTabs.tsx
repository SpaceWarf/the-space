import { useState } from "react";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";
import { ReadOnlyRankingView } from "./ReadOnlyRankingView";
import type { Item } from "../../../state/item";
import "../styles/recipient-rankings-tabs.scss";

type RecipientRankingsTabsProps = {
  recipientRankings: Array<{ ranking: Ranking; user: User }>;
  items: Item[];
  libraryItemsMap?: Map<string, Item>;
  onAddToLibrary?: (tmdbId: number, mediaType: "movie" | "tv", seasonNumber?: number) => Promise<void>;
};

/**
 * RecipientRankingsTabs component
 * Displays tabs for each recipient's ranking (for sender's right side)
 */
export function RecipientRankingsTabs({
  recipientRankings,
  items,
  libraryItemsMap,
  onAddToLibrary,
}: RecipientRankingsTabsProps) {
  const [selectedTabIndex, setSelectedTabIndex] = useState(0);

  /**
   * Gets user initials for display
   */
  const getUserInitials = (user: User): string => {
    if (!user.name) {
      return "U";
    }
    const name = user.name.trim();
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const selectedRecipient = recipientRankings[selectedTabIndex];

  if (recipientRankings.length === 0) {
    return (
      <div className="recipient-rankings-tabs">
        <div className="recipient-rankings-tabs__empty">
          <div className="recipient-rankings-tabs__empty-icon">
            <i className="fas fa-user-friends" aria-hidden="true" />
          </div>
          <h3 className="recipient-rankings-tabs__empty-title">
            No recipients have accepted yet
          </h3>
          <p className="recipient-rankings-tabs__empty-description">
            When someone accepts your share request, their ranking will appear here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="recipient-rankings-tabs">
      <div className="recipient-rankings-tabs__tabs">
        {recipientRankings.map(({ ranking, user }, index) => (
          <button
            key={ranking.id}
            type="button"
            className={`recipient-rankings-tabs__tab ${
              selectedTabIndex === index ? "recipient-rankings-tabs__tab--active" : ""
            }`}
            onClick={() => setSelectedTabIndex(index)}
            aria-label={`View ${user.name || "user"}'s ranking`}
          >
            <div className="recipient-rankings-tabs__tab-avatar">
              {getUserInitials(user)}
            </div>
            <span className="recipient-rankings-tabs__tab-name">
              {user.name || "Unknown User"}
            </span>
          </button>
        ))}
      </div>

      {selectedRecipient && (
        <div className="recipient-rankings-tabs__content">
          <ReadOnlyRankingView
            ranking={selectedRecipient.ranking}
            items={items}
            libraryItemsMap={libraryItemsMap}
            onAddToLibrary={onAddToLibrary}
          />
        </div>
      )}
    </div>
  );
}

