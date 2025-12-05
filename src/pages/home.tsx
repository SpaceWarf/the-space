import { useMemo } from "react";
import { Spinner } from "../components/spinner/spinner";
import { HomeSections, HomeStats } from "../features/home";
import { useLibraryItems } from "../features/library";
import { FirestoreService } from "../services/firestore";
import type { ItemStatus } from "../state/item";
import "./home.scss";
import { PageWrapper } from "./page-wrapper";

/**
 * Home page component
 * Displays currently watching shows and recently added items
 */
export function Home() {
  const { items, loading, refreshItems } = useLibraryItems();

  /**
   * Gets currently watching items (TV series only)
   */
  const currentlyWatching = useMemo(() => {
    return items
      .filter((item) => item.status === "watching" && item.mediaType === "tv")
      .slice(0, 10); // Limit to 10 items
  }, [items]);

  /**
   * Gets recently added items (added in the last week, sorted by creation date, most recent first)
   */
  const recentlyAdded = useMemo(() => {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    return [...items]
      .filter((item) => item.createdAt.getTime() >= oneWeekAgo.getTime())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }, [items]);

  /**
   * Handles status change for an item
   */
  const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
    try {
      await FirestoreService.updateItem(itemId, { status: newStatus });
      await refreshItems();
    } catch (error) {
      console.error("Failed to update item status:", error);
    }
  };

  /**
   * Handles delete button click - opens confirmation modal
   * Note: For now, we'll just refresh. In the future, we can add a modal here too.
   */
  const handleDeleteClick = (itemId: string) => {
    // For now, we'll just log. In the future, we can add a delete modal here.
    console.log("Delete clicked for item:", itemId);
  };

  if (loading) {
    return (
      <PageWrapper>
        <div className="home-loading">
          <Spinner size="large" text="Loading..." centered />
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper>
      <div className="home">
        <h1 className="home__title">Welcome Back</h1>
        <HomeStats items={items} />
        <HomeSections
          currentlyWatching={currentlyWatching}
          recentlyAdded={recentlyAdded}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteClick}
        />
      </div>
    </PageWrapper>
  );
}
