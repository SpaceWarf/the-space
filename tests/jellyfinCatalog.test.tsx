// @vitest-environment jsdom
import { act, useContext } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import type { User } from "firebase/auth";
import { DataProvider } from "../src/contexts/DataProvider";
import { DataContext, type DataContextProps } from "../src/contexts/DataContext";
import { getMediaData, type GetMediaDataResponse } from "../src/services/functions";
vi.mock("../src/services/functions", (): object => ({ getMediaData: vi.fn() }));
vi.mock("../src/services/firestore", (): object => ({ FirestoreService: {
  getUsers: async (): Promise<unknown[]> => [],
  ...Object.fromEntries(["Items", "Lists", "Rankings", "FriendRequests", "Notifications", "ShareRequests"].map((name: string): [string, (id: string, callback: (items: unknown[]) => void) => () => void] =>
    [`subscribeTo${name}`, (_id: string, callback: (items: unknown[]) => void): (() => void) => { callback([]); return (): void => {}; }],
  )),
} }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;
let latest: DataContextProps;
function Probe(): null { latest = useContext(DataContext); return null; }
const user: User = { uid: "user" } as User;
const good: GetMediaDataResponse = { jellyfin: { items: [{ id: "one", kind: "movie", title: "Arrival", playable: true }], error: null }, seerr: { items: [], error: null } };
afterEach(async (): Promise<void> => { if (root) await act(async (): Promise<void> => root.unmount()); vi.resetAllMocks(); });
test("failed refresh preserves catalog but reports unavailable until recovery", async (): Promise<void> => {
  vi.mocked(getMediaData).mockResolvedValue({ data: good });
  root = createRoot(document.createElement("div"));
  await act(async (): Promise<void> => { root.render(<DataProvider firebaseUser={user}><Probe /></DataProvider>); });
  expect(latest.jellyfinLibraryItems).toHaveLength(1);
  vi.mocked(getMediaData).mockResolvedValue({ data: { ...good, jellyfin: { items: [], error: "Unavailable" } } });
  await act(async (): Promise<void> => { await latest.refreshMedia(); });
  expect(latest.jellyfinLibraryItems).toHaveLength(1);
  expect(latest.jellyfinError).toBe("Unavailable");
  vi.mocked(getMediaData).mockResolvedValue({ data: good });
  await act(async (): Promise<void> => { await latest.refreshMedia(); });
  expect(latest.jellyfinError).toBeNull();
});
test("logout prevents an in-flight catalog response from repopulating state", async (): Promise<void> => {
  let resolve!: (value: { data: GetMediaDataResponse }) => void;
  vi.mocked(getMediaData).mockImplementation((): Promise<{ data: GetMediaDataResponse }> => new Promise((done): void => { resolve = done; }));
  root = createRoot(document.createElement("div"));
  await act(async (): Promise<void> => { root.render(<DataProvider firebaseUser={user}><Probe /></DataProvider>); });
  await act(async (): Promise<void> => { root.render(<DataProvider firebaseUser={null}><Probe /></DataProvider>); });
  await act(async (): Promise<void> => { resolve({ data: good }); });
  expect(latest.jellyfinLibraryItems).toEqual([]);
});
test("initial upstream failure settles catalog loading", async (): Promise<void> => {
  vi.mocked(getMediaData).mockResolvedValue({ data: { ...good, jellyfin: { items: [], error: "Unavailable" } } });
  root = createRoot(document.createElement("div"));
  await act(async (): Promise<void> => { root.render(<DataProvider firebaseUser={user}><Probe /></DataProvider>); });
  expect(latest.jellyfinLoaded).toBe(true);
  expect(latest.jellyfinError).toBe("Unavailable");
});
test("switching authenticated users starts a fresh catalog session", async (): Promise<void> => {
  vi.mocked(getMediaData).mockResolvedValue({ data: good });
  root = createRoot(document.createElement("div"));
  await act(async (): Promise<void> => { root.render(<DataProvider firebaseUser={user}><Probe /></DataProvider>); });
  vi.mocked(getMediaData).mockResolvedValue({ data: { ...good, jellyfin: { items: [], error: null } } });
  await act(async (): Promise<void> => { root.render(<DataProvider firebaseUser={{ uid: "other" } as User}><Probe /></DataProvider>); });
  expect(getMediaData).toHaveBeenCalledTimes(2);
  expect(latest.jellyfinLibraryItems).toEqual([]);
});
test("Seerr failure preserves acquisition snapshot without disabling Jellyfin", async (): Promise<void> => {
  const media = { id: 81, tmdbId: 123, mediaType: "movie" as const, status: "available" as const, requests: [], downloads: [], seasons: [] };
  vi.mocked(getMediaData).mockResolvedValue({ data: { ...good, seerr: { items: [media], error: null } } });
  root = createRoot(document.createElement("div"));
  await act(async (): Promise<void> => root.render(<DataProvider firebaseUser={user}><Probe /></DataProvider>));
  vi.mocked(getMediaData).mockResolvedValue({ data: { ...good, seerr: { items: [], error: "Unavailable" } } });
  await act(async (): Promise<void> => { await latest.refreshMedia(); });
  expect(latest.seerrMedia).toEqual([media]);
  expect(latest.seerrError).toBe("Unavailable");
  expect(latest.jellyfinError).toBeNull();
});
test("older refresh cannot clear a newer service failure", async (): Promise<void> => {
  vi.mocked(getMediaData).mockResolvedValue({ data: good });
  root = createRoot(document.createElement("div"));
  await act(async (): Promise<void> => root.render(<DataProvider firebaseUser={user}><Probe /></DataProvider>));
  let resolve!: (value: { data: GetMediaDataResponse }) => void;
  vi.mocked(getMediaData).mockImplementationOnce((): Promise<{ data: GetMediaDataResponse }> => new Promise((done): void => { resolve = done; }));
  const old: Promise<GetMediaDataResponse | null> = latest.refreshMedia();
  vi.mocked(getMediaData).mockResolvedValue({ data: { ...good, seerr: { items: [], error: "New failure" } } });
  await act(async (): Promise<void> => { await latest.refreshMedia(); });
  await act(async (): Promise<void> => { resolve({ data: good }); await old; });
  expect(latest.seerrError).toBe("New failure");
});
