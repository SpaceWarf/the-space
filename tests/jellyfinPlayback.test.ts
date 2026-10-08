import { expect, test, vi, afterEach } from "vitest";
vi.mock("firebase/functions", (): object => ({ getFunctions: vi.fn(), httpsCallable: vi.fn() }));
import { JellyfinService } from "../src/services/jellyfin";
afterEach((): void => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
test("playback preserves Web path and removes inherited query secrets", (): void => {
  vi.stubEnv("VITE_ENV_JELLYFIN_WEB_URL", "https://example.test/jellyfin/web/index.html?token=bad");
  expect(JellyfinService.getPlaybackUrl("one&two")).toBe("https://example.test/jellyfin/web/index.html#/details?id=one%26two");
});
test("unsafe playback URL schemes are rejected", (): void => {
  vi.stubEnv("VITE_ENV_JELLYFIN_WEB_URL", "javascript:alert(1)");
  expect((): string => JellyfinService.getPlaybackUrl("one")).toThrow();
});
test("blocked popup reports failure", (): void => {
  vi.stubGlobal("window", { open: (): null => null });
  expect((): Window => JellyfinService.reservePlaybackWindow()).toThrow("blocked");
});
test("playback isolates the reserved window before navigation", (): void => {
  vi.stubEnv("VITE_ENV_JELLYFIN_WEB_URL", "https://example.test/web/index.html");
  const replace = vi.fn();
  const target: Window = { opener: {}, location: { replace } } as unknown as Window;
  vi.stubGlobal("window", { open: vi.fn((): Window => target) });
  JellyfinService.openForPlayback({ id: "one", kind: "movie", title: "Example", playable: true });
  expect(target.opener).toBeNull();
  expect(replace).toHaveBeenCalledWith("https://example.test/web/index.html#/details?id=one");
});
