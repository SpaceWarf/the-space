import type { Item } from "../state/item";
import type { JellyfinLibraryItem } from "../state/jellyfin";

export function findJellyfinItem(
  item: Pick<Item, "tmdbId" | "title" | "mediaType" | "seasonNumber" | "releaseDate" | "imdbId">,
  catalog: JellyfinLibraryItem[],
  downloaderTitle?: string,
): JellyfinLibraryItem | undefined {
  const candidates: JellyfinLibraryItem[] = catalog.filter((candidate: JellyfinLibraryItem): boolean =>
    candidate.playable && candidate.kind === (item.mediaType === "movie" ? "movie" : "series") &&
    (item.seasonNumber === undefined || catalog.some((episode: JellyfinLibraryItem): boolean =>
      episode.kind === "episode" && episode.playable && episode.seriesId === candidate.id && episode.seasonNumber === item.seasonNumber)),
  );
  const byTmdb: JellyfinLibraryItem | undefined = candidates.find((candidate: JellyfinLibraryItem): boolean => candidate.tmdbId === item.tmdbId);
  if (byTmdb) return byTmdb;
  const byImdb: JellyfinLibraryItem | undefined = item.imdbId ? candidates.find((candidate: JellyfinLibraryItem): boolean => candidate.imdbId === item.imdbId) : undefined;
  if (byImdb) return byImdb;
  const year: number | undefined = item.releaseDate ? Number(item.releaseDate.slice(0, 4)) : undefined;
  for (const title of [item.title, downloaderTitle]) {
    if (!title) continue;
    const matches: JellyfinLibraryItem[] = candidates.filter((candidate: JellyfinLibraryItem): boolean =>
      candidate.tmdbId === undefined &&
      (!item.imdbId || !candidate.imdbId || candidate.imdbId === item.imdbId) &&
      candidate.title.trim().toLowerCase() === title.trim().toLowerCase() &&
      (year === undefined || candidate.year === undefined || candidate.year === year),
    );
    if (matches.length === 1) return matches[0];
  }
  return undefined;
}
