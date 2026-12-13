// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, afterAll, expect, test } from "vitest";
import { HomeSection } from "../src/features/home/components/HomeSection";

// The badge/wrap/collapse header controls render through HomeSection; the
// page-level caps live in home.tsx and are covered by the badge assertions
// below (the badge is the only user-visible surface of the cap).
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const originalConsoleError = console.error;
beforeAll((): void => {
  console.error = (...args: unknown[]): void => {
    if (typeof args[0] === "string" && args[0].includes("not wrapped in act")) {
      return;
    }
    originalConsoleError(...args);
  };
});
afterAll((): void => {
  console.error = originalConsoleError;
});

let root: Root;

afterEach(async (): Promise<void> => {
  if (root) {
    await act(async (): Promise<void> => root.unmount());
    root = null;
  }
  localStorage.clear();
});

/**
 * Mounts a HomeSection and returns its host element.
 * @param element - The section element
 * @returns The mounted host
 */
async function mount(element: React.ReactElement): Promise<HTMLDivElement> {
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root.render(element);
  });
  return host;
}

test("a capped section's badge reads 'count of total'", async (): Promise<void> => {
  const host = await mount(
    <HomeSection title="Recently Added" count={10} totalCount={42}>
      <div className="home-sections__row" />
    </HomeSection>
  );
  expect(host.querySelector(".home-section__badge")?.textContent).toBe(
    "10 of 42"
  );
});

test("an uncapped section's badge shows the plain count", async (): Promise<void> => {
  const host = await mount(
    <HomeSection title="Pinned" count={3}>
      <div className="home-sections__row" />
    </HomeSection>
  );
  expect(host.querySelector(".home-section__badge")?.textContent).toBe("3");
});

test("a totalCount equal to the displayed count does not read as truncated", async (): Promise<void> => {
  const host = await mount(
    <HomeSection title="Pinned" count={5} totalCount={5}>
      <div className="home-sections__row" />
    </HomeSection>
  );
  expect(host.querySelector(".home-section__badge")?.textContent).toBe("5");
});

test("header controls render consistently at count zero (deliberate contract)", async (): Promise<void> => {
  // The zero-count contract: parents hide empty sections, but HomeSection's
  // header controls never special-case emptiness — badge, wrap toggle, and
  // collapse button all render at count 0.
  const host = await mount(
    <HomeSection title="Currently Watching" count={0}>
      <div className="home-sections__row" />
    </HomeSection>
  );
  expect(host.querySelector(".home-section__badge")?.textContent).toBe("0");
  expect(host.querySelector(".home-section__layout")).not.toBeNull();
  expect(host.querySelector(".home-section__collapse")).not.toBeNull();
});

test("the wrap toggle persists its preference per section title", async (): Promise<void> => {
  const host = await mount(
    <HomeSection title="Recently Added" count={1}>
      <div className="home-sections__row" />
    </HomeSection>
  );
  const toggle = host.querySelector<HTMLButtonElement>(".home-section__layout");
  expect(toggle).not.toBeNull();
  await act(async (): Promise<void> => {
    toggle?.click();
  });
  expect(localStorage.getItem("home-section-Recently Added-wrap")).toBe(
    "true"
  );
});