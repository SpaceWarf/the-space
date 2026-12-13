// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { FilterPanel } from "../src/components/filters/FilterPanel";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root | null = null;
let host: HTMLDivElement | null = null;

/**
 * Overrides window.innerWidth (jsdom defaults to 1024). The property is
 * configurable, so tests can simulate the mobile/desktop breakpoints.
 * @param width - The viewport width to simulate
 */
function setInnerWidth(width: number): void {
  Object.defineProperty(window, "innerWidth", {
    value: width,
    configurable: true,
    writable: true,
  });
}

afterEach(async (): Promise<void> => {
  if (root) {
    await act(async (): Promise<void> => {
      root?.unmount();
    });
    root = null;
  }
  host?.remove();
  host = null;
  setInnerWidth(1024);
});

test("starts expanded on desktop, collapses on header click, and re-expands on resize", async (): Promise<void> => {
  setInnerWidth(1024);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <FilterPanel hasActiveFilters={false} onReset={vi.fn()}>
        <div className="panel-test-body" />
      </FilterPanel>
    );
  });

  expect(host.querySelector(".filters-panel__content")).not.toBeNull();

  const header = host.querySelector(".filters-panel__header-content");
  expect(header).not.toBeNull();
  await act(async (): Promise<void> => {
    header?.click();
  });
  expect(host.querySelector(".filters-panel__content")).toBeNull();

  // Growing the window past the mobile breakpoint re-expands the panel.
  await act(async (): Promise<void> => {
    window.dispatchEvent(new Event("resize"));
  });
  expect(host.querySelector(".filters-panel__content")).not.toBeNull();
});

test("starts collapsed on mobile and auto-expands when the window grows", async (): Promise<void> => {
  setInnerWidth(500);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <FilterPanel hasActiveFilters={false} onReset={vi.fn()}>
        <div className="panel-test-body" />
      </FilterPanel>
    );
  });

  expect(host.querySelector(".filters-panel__content")).toBeNull();

  setInnerWidth(1024);
  await act(async (): Promise<void> => {
    window.dispatchEvent(new Event("resize"));
  });
  expect(host.querySelector(".filters-panel__content")).not.toBeNull();
});

test("the reset button appears only while a filter is active and does not toggle the panel", async (): Promise<void> => {
  const onReset = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <FilterPanel hasActiveFilters={false} onReset={onReset}>
        <div className="panel-test-body" />
      </FilterPanel>
    );
  });

  const hiddenButton = host.querySelector<HTMLButtonElement>(
    ".filters-panel__reset"
  );
  expect(hiddenButton).not.toBeNull();
  expect(hiddenButton?.style.visibility).toBe("hidden");

  await act(async (): Promise<void> => {
    root?.render(
      <FilterPanel hasActiveFilters={true} onReset={onReset}>
        <div className="panel-test-body" />
      </FilterPanel>
    );
  });

  const visibleButton = host.querySelector<HTMLButtonElement>(
    ".filters-panel__reset"
  );
  expect(visibleButton?.style.visibility).toBe("visible");

  // Clicking reset calls onReset and leaves the panel expanded (the click must
  // not bubble into the header's toggle).
  await act(async (): Promise<void> => {
    visibleButton?.click();
  });
  expect(onReset).toHaveBeenCalledTimes(1);
  expect(host.querySelector(".filters-panel__content")).not.toBeNull();
});
