// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { useRecentlyAdded } from "../src/features/discover/hooks/useRecentlyAdded";
import type { JellyfinLibraryItem } from "../src/state/jellyfin";
import { TmdbService } from "../src/services/tmdb";
import { clearJellyfinCaches, recentMoviesCache, recentDetailsCache, resolvedMovieIdsCache } from "../src/utils/jellyfinCache";
vi.mock("../src/services/tmdb", (): object => ({ TmdbService: { getMovieDetails: vi.fn(), findByImdbId: vi.fn(), searchMovieByTitleYear: vi.fn() } }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
test("cache invalidation clears catalog and enrichment identity", (): void => {
  recentMoviesCache.set("old-session", []);
  recentDetailsCache.set("old-session", []);
  resolvedMovieIdsCache.set("old-session", null);
  clearJellyfinCaches();
  expect([recentMoviesCache.size, recentDetailsCache.size, resolvedMovieIdsCache.size]).toEqual([0, 0, 0]);
});
test("recent enrichment preserves order, deduplicates and clears empty source", async (): Promise<void> => {
  vi.mocked(TmdbService.getMovieDetails).mockImplementation(async (id: number): Promise<Awaited<ReturnType<typeof TmdbService.getMovieDetails>>> => ({ id, title: String(id), genres: [] }) as unknown as Awaited<ReturnType<typeof TmdbService.getMovieDetails>>);
  let results: number[] = [];
  function Probe({ movies }: { movies: JellyfinLibraryItem[] }): null { results = useRecentlyAdded(movies, true).results.map((movie): number => movie.id); return null; }
  const movies: JellyfinLibraryItem[] = [2, 1, 2].map((id: number, index: number): JellyfinLibraryItem => ({ id: `recent-${index}`, kind: "movie", title: "Example", tmdbId: id, playable: true }));
  const root: Root = createRoot(document.createElement("div"));
  await act(async (): Promise<void> => { root.render(<Probe movies={movies} />); });
  expect(results).toEqual([2, 1]);
  await act(async (): Promise<void> => { root.render(<Probe movies={[]} />); });
  expect(results).toEqual([]);
  await act(async (): Promise<void> => root.unmount());
});
