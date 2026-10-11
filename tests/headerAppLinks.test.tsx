// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import { Header } from "../src/components/header/Header";

vi.mock("../src/components/notifications", (): object => ({ NotificationsDropdown: (): null => null }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

test("header app logos link to Jellyfin and Seerr beside notifications", async (): Promise<void> => {
  const host: HTMLDivElement = document.createElement("div");
  const root = createRoot(host);
  try {
    await act(async (): Promise<void> => { root.render(<MemoryRouter><Header /></MemoryRouter>); });
    for (const [name, url] of [["Jellyfin", "https://watch.the-space.tv"], ["Seerr", "https://request.the-space.tv"]]) {
      const link: HTMLAnchorElement | null = host.querySelector(`a[aria-label="Open ${name} (opens in a new tab)"]`);
      expect(link?.getAttribute("href")).toBe(url);
      expect(link?.target).toBe("_blank");
      expect(link?.rel).toBe("noopener noreferrer");
      expect(link?.querySelector("img")?.getAttribute("src")).toBeTruthy();
      expect(link?.parentElement?.className).toBe("header__actions");
    }
  } finally {
    await act(async (): Promise<void> => root.unmount());
  }
});
