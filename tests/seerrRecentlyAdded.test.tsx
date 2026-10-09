// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { useRecentlyAdded } from "../src/features/discover/hooks/useRecentlyAdded";
import type { SeerrMedia } from "../src/state/seerr";
import { TmdbService } from "../src/services/tmdb";
import { clearRecentlyAddedCache, recentDetailsCache } from "../src/utils/recentlyAddedCache";
vi.mock("../src/services/tmdb", (): object => ({ TmdbService: { getMovieDetails: vi.fn(), findByImdbId: vi.fn(), searchMovieByTitleYear: vi.fn() } }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
test("cache invalidation clears catalog and enrichment identity", (): void => {
  recentDetailsCache.set("old-session", []);
  clearRecentlyAddedCache();
  expect(recentDetailsCache.size).toBe(0);
});
test("recent enrichment preserves order, deduplicates and clears empty source", async (): Promise<void> => {
  vi.mocked(TmdbService.getMovieDetails).mockImplementation(async (id: number): Promise<Awaited<ReturnType<typeof TmdbService.getMovieDetails>>> => ({ id, title: String(id), genres: [] }) as unknown as Awaited<ReturnType<typeof TmdbService.getMovieDetails>>);
  let results: number[] = [];
  function Probe({ movies }: { movies: SeerrMedia[] }): null { results = useRecentlyAdded(movies, true).results.map((movie): number => movie.id); return null; }
  const movies: SeerrMedia[] = [2, 1, 2].map((id: number, index: number): SeerrMedia => ({ id: index + 1, mediaType: "movie", tmdbId: id, status: "available", requests: [], downloads: [], seasons: [] }));
  const root: Root = createRoot(document.createElement("div"));
  await act(async (): Promise<void> => { root.render(<Probe movies={movies} />); });
  expect(results).toEqual([2, 1]);
  await act(async (): Promise<void> => { root.render(<Probe movies={[]} />); });
  expect(results).toEqual([]);
  await act(async (): Promise<void> => root.unmount());
});
