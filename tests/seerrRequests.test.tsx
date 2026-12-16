// @vitest-environment jsdom
import { act, useContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { DataContext, type DataContextProps } from "../src/contexts/DataContext";
import { Poster } from "../src/components/poster/Poster";
import { SeerrService } from "../src/services/seerr";
import type { Item } from "../src/state/item";
vi.mock("../src/services/seerr", (): object => ({ SeerrService: { requestMedia: vi.fn() } }));
vi.mock("../src/services/firestore", (): object => ({ FirestoreService: { getDeleteLock: vi.fn(async (): Promise<null> => null) } }));
vi.mock("../src/services/tmdb", (): object => ({ TmdbService: { getImageUrl: (): string => "poster" } }));
vi.mock("../src/hooks", (): object => ({ useToast: (): (() => void) => (): void => {}, useUserRole: (): object => ({ admin: false }) }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;
afterEach(async (): Promise<void> => { if (root) await act(async (): Promise<void> => root.unmount()); vi.clearAllMocks(); });
const item: Item = { id: "mine", tmdbId: 123, mediaType: "movie", title: "Example", releaseDate: null, genres: [] } as unknown as Item;
const tvSeasonItem: Item = { id: "s2", tmdbId: 123, mediaType: "tv", seasonNumber: 2, title: "Example", releaseDate: null, genres: [] } as unknown as Item;
async function render(overrides: Partial<DataContextProps>, targetItem: Item = item): Promise<HTMLDivElement> {
  const host = document.createElement("div");
  root = createRoot(host);
  let defaults!: DataContextProps;
  function Defaults(): null { defaults = useContext(DataContext); return null; }
  await act(async (): Promise<void> => root.render(<Defaults />));
  await act(async (): Promise<void> => root.render(<DataContext.Provider value={{ ...defaults, ...overrides }}><Poster item={targetItem} /></DataContext.Provider>));
  return host;
}
test("requests send only typed identity and suppress double clicks", async (): Promise<void> => {
  let resolve!: (value: { outcome: "submitted"; media: null }) => void;
  vi.mocked(SeerrService.requestMedia).mockImplementation(() => new Promise((done): void => { resolve = done; }));
  const host = await render({ refreshMedia: async (): Promise<null> => null });
  const button = host.querySelector<HTMLButtonElement>('[aria-label="Add to download"]');
  await act(async (): Promise<void> => { button?.click(); button?.click(); });
  expect(SeerrService.requestMedia).toHaveBeenCalledTimes(1);
  expect(SeerrService.requestMedia).toHaveBeenCalledWith({ mediaType: "movie", tmdbId: 123 }, undefined);
  await act(async (): Promise<void> => { resolve({ outcome: "submitted", media: null }); });
});
test("TV season items take per-season state from Sonarr and request only their season", async (): Promise<void> => {
  const media = { id: 81, mediaType: "tv" as const, tmdbId: 123, status: "available" as const, jellyfinMediaId: "a".repeat(32), requests: [], downloads: [], seasons: [] };
  vi.mocked(SeerrService.requestMedia).mockResolvedValue({ outcome: "submitted", media: null });
  // Sonarr says season 2 has files: the S2 card shows the indicator and Play.
  const downloaded = await render({ seerrMedia: [media], sonarrLoaded: true, sonarrError: null, sonarrSeasons: { 123: [2] } }, tvSeasonItem);
  expect(downloaded.querySelector(".poster__download-indicator--downloaded")).not.toBeNull();
  expect(downloaded.querySelector('[aria-label="Play in Jellyfin"]')).not.toBeNull();
  // Season 1 has no files: no indicator, no Play, but the download button requests just season 1.
  const missing = await render({ seerrMedia: [media], sonarrLoaded: true, sonarrError: null, sonarrSeasons: { 123: [2] } }, { ...tvSeasonItem, id: "s1", seasonNumber: 1 });
  expect(missing.querySelector(".poster__download-indicator")).toBeNull();
  expect(missing.querySelector('[aria-label="Play in Jellyfin"]')).toBeNull();
  const button = missing.querySelector<HTMLButtonElement>('[aria-label="Add to download"]');
  await act(async (): Promise<void> => { button?.click(); });
  expect(SeerrService.requestMedia).toHaveBeenCalledWith({ mediaType: "tv", tmdbId: 123 }, [1]);
});
test("TV season items fall back to show-level Seerr status when Sonarr is unavailable", async (): Promise<void> => {
  const media = { id: 81, mediaType: "tv" as const, tmdbId: 123, status: "available" as const, jellyfinMediaId: "a".repeat(32), requests: [], downloads: [], seasons: [] };
  const host = await render({ seerrMedia: [media], sonarrError: "Sonarr is unavailable.", sonarrSeasons: {} }, tvSeasonItem);
  expect(host.querySelector(".poster__download-indicator--downloaded")).not.toBeNull();
});
test("Seerr outage disables playback even with a retained media snapshot", async (): Promise<void> => {
  const host = await render({ seerrError: "Unavailable", seerrMedia: [{ id: 1, mediaType: "movie", tmdbId: 123, status: "available", jellyfinMediaId: "jf", requests: [], downloads: [], seasons: [] }] });
  expect(host.querySelector('[aria-label="Play in Jellyfin"]')).toBeNull();
  expect(host.querySelector('[aria-label="Add to download"]')).toBeNull();
  expect(host.querySelector(".poster__download-indicator--downloaded")).not.toBeNull();
});
test("available Seerr media exposes Play only when a Jellyfin ID is present", async (): Promise<void> => {
  const media = { id: 1, mediaType: "movie" as const, tmdbId: 123, status: "available" as const, jellyfinMediaId: "a".repeat(32), requests: [], downloads: [], seasons: [] };
  const host = await render({ seerrMedia: [media] });
  expect(host.querySelector('[aria-label="Play in Jellyfin"]')).not.toBeNull();
  await act(async (): Promise<void> => root.unmount());
  const missing = await render({ seerrMedia: [{ ...media, jellyfinMediaId: undefined }] });
  expect(missing.querySelector('[aria-label="Play in Jellyfin"]')).toBeNull();
  expect(missing.querySelector(".poster__download-indicator--downloaded")).not.toBeNull();
});
test("blocklisted has no status tag or request button", async (): Promise<void> => {
  const host = await render({ seerrMedia: [{ id: 81, mediaType: "movie", tmdbId: 123, status: "blocklisted", requests: [], seasons: [], downloads: [] }] });
  expect(host.querySelector(".poster__download-indicator")).toBeNull();
  expect(host.querySelector('[aria-label="Add to download"]')).toBeNull();
});
