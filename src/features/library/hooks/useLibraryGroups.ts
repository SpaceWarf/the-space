import { useMemo } from "react";
import { ITEM_STATUS } from "../../../constants";
import type { Item, ItemStatus } from "../../../state/item";
import type { GroupByMode } from "../../../components/view-controls";

/**
 * A named group of items produced by {@link groupItemsBy}.
 */
export type ItemGroup = {
  /** Stable group key (genre id, decade start year, media type, or status) */
  key: string;
  /** Human-readable group title */
  label: string;
  /** The group's items, in the order they appeared in the source list */
  items: Item[];
};

/**
 * Groups items by the active group-by mode. Status grouping keeps its fixed
 * To Watch / Watching / Watched order (handled by the status-keyed record,
 * not this function). Genre, decade, and media-type grouping sort their groups
 * alphabetically/numerically; decade grouping collects items with no release
 * date into a trailing "Other" group, and genre grouping simply omits items
 * with no genres.
 *
 * @param items - The items to group
 * @param mode - The active grouping mode
 * @returns An ordered group list (empty for "status" and "none")
 */
export function groupItemsBy(
  items: Item[],
  mode: GroupByMode
): ItemGroup[] {
  switch (mode) {
    case "genre": {
      const groups = new Map<number, ItemGroup>();
      items.forEach((item) => {
        (item.genres ?? []).forEach((genre) => {
          const existing = groups.get(genre.id);
          if (existing) {
            existing.items.push(item);
          } else {
            groups.set(genre.id, {
              key: `genre-${genre.id}`,
              label: genre.name,
              items: [item],
            });
          }
        });
      });
      return Array.from(groups.values()).sort((a, b) =>
        a.label.localeCompare(b.label)
      );
    }
    case "decade": {
      const groups = new Map<number, ItemGroup>();
      let other: ItemGroup | null = null;
      items.forEach((item) => {
        const year = item.releaseDate
          ? new Date(item.releaseDate).getFullYear()
          : NaN;
        if (Number.isNaN(year)) {
          if (!other) {
            other = { key: "decade-other", label: "Other", items: [] };
          }
          other.items.push(item);
          return;
        }
        const decade = Math.floor(year / 10) * 10;
        const existing = groups.get(decade);
        if (existing) {
          existing.items.push(item);
        } else {
          groups.set(decade, {
            key: `decade-${decade}`,
            label: `${decade}s`,
            items: [item],
          });
        }
      });
      const decades = Array.from(groups.values()).sort(
        (a, b) => Number(a.key.replace("decade-", "")) - Number(b.key.replace("decade-", ""))
      );
      return other ? [...decades, other] : decades;
    }
    case "mediaType": {
      const groups = new Map<string, ItemGroup>();
      items.forEach((item) => {
        const existing = groups.get(item.mediaType);
        if (existing) {
          existing.items.push(item);
        } else {
          groups.set(item.mediaType, {
            key: `media-${item.mediaType}`,
            label: item.mediaType === "movie" ? "Movies" : "TV Shows",
            items: [item],
          });
        }
      });
      return Array.from(groups.values()).sort((a, b) =>
        a.label.localeCompare(b.label)
      );
    }
    case "status":
    case "none":
    default:
      // Status grouping is handled by the status-keyed record below; "none"
      // renders a flat grid and never groups.
      return [];
  }
}

/**
 * Hook for grouping items by status
 */
export function useLibraryGroups(items: Item[]) {
  /**
   * Groups items by status
   */
  const itemsByStatus = useMemo(() => {
    const grouped: Record<ItemStatus, Item[]> = {
      [ITEM_STATUS.TO_WATCH]: [],
      [ITEM_STATUS.WATCHING]: [],
      [ITEM_STATUS.WATCHED]: [],
    };

    items.forEach((item) => {
      grouped[item.status].push(item);
    });

    return grouped;
  }, [items]);

  return itemsByStatus;
}