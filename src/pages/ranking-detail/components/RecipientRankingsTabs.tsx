import { useSearchParams } from "react-router";
import type { Ranking } from "../../../state/ranking";
import type { User } from "../../../state/user";
import { getUserInitials } from "../../../utils/userInitials";
import { ReadOnlyRankingView } from "./ReadOnlyRankingView";
import type { Item } from "../../../state/item";
import "../styles/recipient-rankings-tabs.scss";

type RecipientRankingsTabsProps = {
  recipientRankings: Array<{ ranking: Ranking; user: User | null }>;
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
  const [searchParams, setSearchParams] = useSearchParams();
  const recipientParam = searchParams.get("recipient");

  // Resolve the active recipient from the URL (falls back to the first).
  const foundIndex = recipientRankings.findIndex(
    ({ user }) => user?.id === recipientParam
  );
  const selectedTabIndex = foundIndex >= 0 ? foundIndex : 0;
  const selectedRecipient = recipientRankings[selectedTabIndex];

  /**
   * Selects a recipient tab by writing its user id to the URL.
   */
  const handleSelectRecipient = (userId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set("recipient", userId);
    setSearchParams(next, { replace: true });
  };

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
            onClick={() => user && handleSelectRecipient(user.id)}
            aria-label={`View ${user?.name || "user"}'s ranking`}
          >
            <div className="recipient-rankings-tabs__tab-avatar">
              {getUserInitials(user)}
            </div>
            <span className="recipient-rankings-tabs__tab-name">
              {user?.name || "Unknown User"}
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

