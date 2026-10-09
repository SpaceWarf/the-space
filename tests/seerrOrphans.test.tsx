// @vitest-environment jsdom
import { act, useContext } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { DataContext } from "../src/contexts/DataContext";
import { AdminOrphanedDownloadsSection } from "../src/features/profile/components/AdminOrphanedDownloadsSection";
import { FirestoreService } from "../src/services/firestore";
import type { Item } from "../src/state/item";
vi.mock("../src/services/firestore", () => ({ FirestoreService: { getAllLibraryItems: vi.fn(async (): Promise<unknown[]> => []), getAdminLockedItems: vi.fn(async (): Promise<unknown[]> => []) } }));
vi.mock("../src/services/tmdb", () => ({ TmdbService: { getMovieDetails: async (): Promise<object> => ({ title: "Example", release_date: "2020-01-01" }), getTvDetails: async (): Promise<object> => ({ name: "Example TV", first_air_date: "2020-01-01" }) } }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
test("orphan cleanup labels limited inventory and removes keep-files controls", async (): Promise<void> => {
  const container = document.createElement("div");
  const root = createRoot(container);
  function Probe(): React.ReactElement { const context = useContext(DataContext); return <DataContext.Provider value={{ ...context, seerrMedia: [], seerrError: null }}><AdminOrphanedDownloadsSection /></DataContext.Provider>; }
  await act(async (): Promise<void> => root.render(<Probe />));
  expect(container.textContent).toMatch(/known to Seerr/i);
  expect(container.textContent).not.toMatch(/size on disk|reclaimed|keep files/i);
  await act(async (): Promise<void> => root.unmount());
});
test("movie and TV with the same numeric ID do not share active-library exclusions", async (): Promise<void> => {
  vi.mocked(FirestoreService.getAllLibraryItems).mockResolvedValue([{ tmdbId: 123, mediaType: "movie", status: "watching" }] as Item[]);
  const container = document.createElement("div");
  const root = createRoot(container);
  function Probe(): React.ReactElement {
    const context = useContext(DataContext);
    return <DataContext.Provider value={{ ...context, seerrMedia: [
      { id: 81, tmdbId: 123, mediaType: "movie", status: "available", requests: [], seasons: [], downloads: [] },
      { id: 82, tmdbId: 123, mediaType: "tv", status: "partial", requests: [], seasons: [], downloads: [] },
    ] }}><AdminOrphanedDownloadsSection /></DataContext.Provider>;
  }
  await act(async (): Promise<void> => root.render(<Probe />));
  expect(container.textContent).toContain("Example TV");
  expect(container.querySelectorAll("li")).toHaveLength(1);
  await act(async (): Promise<void> => root.unmount());
});
