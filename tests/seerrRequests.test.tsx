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
async function render(overrides: Partial<DataContextProps>): Promise<HTMLDivElement> {
  const host = document.createElement("div");
  root = createRoot(host);
  let defaults!: DataContextProps;
  function Defaults(): null { defaults = useContext(DataContext); return null; }
  await act(async (): Promise<void> => root.render(<Defaults />));
  await act(async (): Promise<void> => root.render(<DataContext.Provider value={{ ...defaults, ...overrides }}><Poster item={item} /></DataContext.Provider>));
  return host;
}
test("requests send only typed identity and suppress double clicks", async (): Promise<void> => {
  let resolve!: (value: { outcome: "submitted"; media: null }) => void;
  vi.mocked(SeerrService.requestMedia).mockImplementation(() => new Promise((done): void => { resolve = done; }));
  const host = await render({ refreshMedia: async (): Promise<null> => null });
  const button = host.querySelector<HTMLButtonElement>('[aria-label="Add to download"]');
  await act(async (): Promise<void> => { button?.click(); button?.click(); });
  expect(SeerrService.requestMedia).toHaveBeenCalledTimes(1);
  expect(SeerrService.requestMedia).toHaveBeenCalledWith({ mediaType: "movie", tmdbId: 123 });
  await act(async (): Promise<void> => { resolve({ outcome: "submitted", media: null }); });
});
test("Jellyfin Play remains available during Seerr outage", async (): Promise<void> => {
  const host = await render({ seerrError: "Unavailable", jellyfinLibraryItems: [{ id: "jf", kind: "movie", title: "Example", tmdbId: 123, playable: true }] });
  expect(host.querySelector('[aria-label="Play in Jellyfin"]')).not.toBeNull();
  expect(host.querySelector('[aria-label="Add to download"]')).toBeNull();
  expect(host.querySelector(".poster__download-indicator--downloaded")).not.toBeNull();
});
test("blocklisted has no status tag or request button", async (): Promise<void> => {
  const host = await render({ seerrMedia: [{ id: 81, mediaType: "movie", tmdbId: 123, status: "blocklisted", requests: [], seasons: [], downloads: [] }] });
  expect(host.querySelector(".poster__download-indicator")).toBeNull();
  expect(host.querySelector('[aria-label="Add to download"]')).toBeNull();
});
