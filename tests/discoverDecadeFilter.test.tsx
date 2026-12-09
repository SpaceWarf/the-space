// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { expect, test } from "vitest";
import { DiscoverFilters } from "../src/features/discover/components/DiscoverFilters";
import { DEFAULT_DISCOVER_FILTERS } from "../src/features/discover/constants";
import type { DiscoverFilters as DiscoverFiltersState } from "../src/state/discover";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/** The filter state most recently rendered by the harness, for assertions. */
let latestFilters: DiscoverFiltersState;

/**
 * Mirrors how the Discover page hosts DiscoverFilters: the filter state lives
 * in useState and the page passes the raw setState function as onChange.
 */
function Harness(): null {
  const [filters, setFilters] =
    useState<DiscoverFiltersState>(DEFAULT_DISCOVER_FILTERS);
  latestFilters = filters;
  return (
    <DiscoverFilters
      filters={filters}
      onChange={setFilters}
      genres={[]}
      genresLoading={false}
      showLength={false}
      showSearch={false}
      showLanguage={false}
    />
  );
}

/**
 * Finds a button in the host by its aria-label and clicks it inside act().
 * @param host - The mounted render host
 * @param ariaLabel - The button's aria-label
 * @returns The clicked button
 */
function clickButton(host: HTMLElement, ariaLabel: string): HTMLButtonElement {
  const button = host.querySelector<HTMLButtonElement>(
    `button[aria-label="${ariaLabel}"]`
  );
  if (!button) {
    throw new Error(`Button with aria-label "${ariaLabel}" was not rendered`);
  }
  act(() => {
    button.click();
  });
  return button;
}

/**
 * Finds an open dropdown option by its visible text and clicks it inside act().
 * @param host - The mounted render host
 * @param text - The option's text content
 * @returns The clicked option button
 */
function clickOption(host: HTMLElement, text: string): HTMLButtonElement {
  const option = [...host.querySelectorAll("button")].find(
    (candidate) => candidate.textContent?.trim() === text
  );
  if (!option) {
    throw new Error(`Option "${text}" was not rendered`);
  }
  act(() => {
    option.click();
  });
  return option;
}

test("selecting a decade sticks and reveals the year filter", async (): Promise<
  void
> => {
  const host: HTMLDivElement = document.createElement("div");
  document.body.append(host);
  const root: Root = createRoot(host);
  try {
    await act(async (): Promise<void> => {
      root.render(<Harness />);
    });

    // Open the Decade dropdown and pick the 1990s. YearFilter notifies both
    // onDecadeChange and onYearChange(null) in one click; the decade must
    // survive that composed update (regression: it was clobbered back to null
    // by the stale-props spread in the second notification).
    clickButton(host, "Decade filter");
    clickOption(host, "1990s");

    expect(latestFilters.decade).toBe(1990);
    expect(latestFilters.year).toBeNull();

    // The year dropdown only renders while a decade is selected.
    clickButton(host, "Year filter");
    clickOption(host, "1995");

    expect(latestFilters.year).toBe(1995);
    expect(latestFilters.decade).toBe(1990);

    // The decade button now shows the selected decade...
    const decadeButton = host.querySelector<HTMLButtonElement>(
      'button[aria-label="Decade filter"]'
    );
    expect(decadeButton?.textContent?.trim()).toContain("1990s");

    // ...and clearing the decade removes the year filter again.
    clickButton(host, "Clear decade");
    expect(latestFilters.decade).toBeNull();
    expect(latestFilters.year).toBeNull();
    expect(host.querySelector('button[aria-label="Year filter"]')).toBeNull();
  } finally {
    await act(async (): Promise<void> => root.unmount());
    host.remove();
  }
});