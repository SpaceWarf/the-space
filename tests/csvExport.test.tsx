// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ExportCsvModal } from "../src/components/export-csv/ExportCsvModal";
import { ExportMenu } from "../src/components/export-csv/ExportMenu";
import {
  buildCsv,
  buildExportFilename,
  downloadCsvFile,
  type ExportColumn,
  type ExportRow,
} from "../src/components/export-csv/csv";
import {
  ITEM_EXPORT_COLUMNS,
  RANKING_EXPORT_COLUMNS,
} from "../src/components/export-csv/exportColumns";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root | null = null;
let host: HTMLDivElement | null = null;

/**
 * Reads a Blob's text content (jsdom's Blob has no .text(); FileReader +
 * TextDecoder with ignoreBOM keeps the BOM visible for assertions).
 * @param blob - The blob to read
 * @returns The decoded text
 */
function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (): void =>
      resolve(new TextDecoder("utf-8", { ignoreBOM: true }).decode(reader.result as ArrayBuffer));
    reader.onerror = (): void => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Stubs URL.createObjectURL / URL.revokeObjectURL for a test.
 * @returns The spies (createObjectURL's first call's first argument is the Blob)
 */
function stubObjectURL(): {
  createObjectURL: ReturnType<typeof vi.fn>;
  revokeObjectURL: ReturnType<typeof vi.fn>;
} {
  const createObjectURL = vi.fn((): string => "blob:stub");
  const revokeObjectURL = vi.fn();
  Object.defineProperty(URL, "createObjectURL", {
    value: createObjectURL,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    value: revokeObjectURL,
    configurable: true,
    writable: true,
  });
  return { createObjectURL, revokeObjectURL };
}

/**
 * Builds a baseline export row with the given overrides.
 * @param overrides - Fields to set on the row
 * @returns The row
 */
function makeRow(overrides: Partial<ExportRow> = {}): ExportRow {
  return {
    tmdbId: 1,
    title: "Dune",
    mediaType: "movie",
    releaseDate: "2021-10-22",
    voteAverage: 8,
    genres: [{ id: 878, name: "Sci-Fi" }],
    runtime: 155,
    director: "Denis Villeneuve",
    productionCompany: "Legendary",
    status: "watched",
    watchedAt: new Date("2026-02-01T00:00:00.000Z"),
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

/**
 * Finds a button in the rendered host by its exact text content.
 * @param text - The button's text
 * @returns The button, or undefined
 */
function findButton(text: string): HTMLButtonElement | undefined {
  return [...(host?.querySelectorAll("button") ?? [])].find(
    (button) => button.textContent?.trim() === text
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(async (): Promise<void> => {
  if (root) {
    await act(async (): Promise<void> => {
      root?.unmount();
    });
    root = null;
  }
  host?.remove();
  host = null;
  vi.restoreAllMocks();
  window.localStorage.clear();
});

// ---------------------------------------------------------------------------
// buildCsv
// ---------------------------------------------------------------------------

test("buildCsv escapes commas, quotes, and newlines per RFC 4180", (): void => {
  const columns: ExportColumn[] = [
    { id: "title", label: "Title", getValue: (row) => row.title },
    { id: "rating", label: "Rating", getValue: (row) => row.voteAverage },
    { id: "missing", label: "Missing", getValue: () => null },
  ];
  const rows: ExportRow[] = [
    { title: 'Dune, Part "I"', voteAverage: 8.1 },
    { title: "Line\nbreak", voteAverage: null },
    { title: undefined, voteAverage: undefined },
  ];

  expect(buildCsv(rows, columns)).toBe(
    "Title,Rating,Missing\r\n" +
      '"Dune, Part ""I""",8.1,\r\n' +
      '"Line\nbreak",,\r\n' +
      ",,"
  );
});

test("buildCsv with no rows yields the header row alone", (): void => {
  const columns: ExportColumn[] = [
    { id: "title", label: "Title", getValue: (row) => row.title },
    { id: "rating", label: "Rating", getValue: (row) => row.voteAverage },
  ];
  expect(buildCsv([], columns)).toBe("Title,Rating");
});

// ---------------------------------------------------------------------------
// Column catalogs
// ---------------------------------------------------------------------------

test("the item catalog maps rows onto cells", (): void => {
  const byId = new Map(ITEM_EXPORT_COLUMNS.map((c) => [c.id, c]));
  const row = makeRow({
    mediaType: "tv",
    releaseDate: "2022-02-24",
    voteAverage: 8.7,
    genres: [
      { id: 18, name: "Drama" },
      { id: 9648, name: "Mystery" },
    ],
    episodeRunTime: [55],
    runtime: undefined,
    director: undefined,
    creator: "Dan Erickson",
    status: "watching",
    seasonNumber: 2,
  });

  expect(byId.get("title")?.getValue(row)).toBe("Dune");
  expect(byId.get("mediaType")?.getValue(row)).toBe("TV");
  expect(byId.get("mediaType")?.getValue(makeRow())).toBe("Movie");
  expect(byId.get("releaseDate")?.getValue(row)).toBe("2022-02-24");
  expect(byId.get("year")?.getValue(row)).toBe("2022");
  expect(byId.get("year")?.getValue(makeRow({ releaseDate: null }))).toBe("");
  expect(byId.get("voteAverage")?.getValue(row)).toBe(8.7);
  expect(byId.get("voteAverage")?.getValue(makeRow({ voteAverage: null }))).toBe("");
  expect(byId.get("genres")?.getValue(row)).toBe("Drama, Mystery");
  expect(byId.get("genres")?.getValue(makeRow({ genres: undefined }))).toBe("");
  // TV rows read the first typical episode runtime; movie rows read runtime.
  expect(byId.get("runtime")?.getValue(row)).toBe(55);
  expect(byId.get("runtime")?.getValue(makeRow())).toBe(155);
  expect(byId.get("directorCreator")?.getValue(row)).toBe("Dan Erickson");
  expect(byId.get("directorCreator")?.getValue(makeRow())).toBe("Denis Villeneuve");
  expect(byId.get("productionCompany")?.getValue(row)).toBe("Legendary");
  expect(byId.get("seasonNumber")?.getValue(row)).toBe(2);
  expect(byId.get("seasonNumber")?.getValue(makeRow())).toBe("");
  expect(byId.get("status")?.getValue(row)).toBe("Watching");
  expect(byId.get("status")?.getValue(makeRow({ status: "to_watch" }))).toBe("To watch");
  // Unknown status values pass through rather than disappearing.
  expect(byId.get("status")?.getValue(makeRow({ status: "legacy" }))).toBe("legacy");
  expect(byId.get("status")?.getValue(makeRow({ status: undefined }))).toBe("");
  expect(byId.get("watchedAt")?.getValue(row)).toBe("2026-02-01");
  expect(byId.get("watchedAt")?.getValue(makeRow({ watchedAt: null }))).toBe("");
  expect(byId.get("createdAt")?.getValue(row)).toBe("2026-01-01");
  expect(byId.get("tmdbId")?.getValue(row)).toBe(1);
});

test("the ranking catalog leads with Rank and omits library-only columns", (): void => {
  const ids = RANKING_EXPORT_COLUMNS.map((column) => column.id);
  expect(ids[0]).toBe("rank");
  expect(ids).not.toContain("status");
  expect(ids).not.toContain("watchedAt");
  expect(ids).not.toContain("createdAt");
  expect(ids).not.toContain("productionCompany");
  expect(ids).not.toContain("directorCreator");

  const rankColumn = RANKING_EXPORT_COLUMNS[0];
  expect(rankColumn.getValue({ rank: 3 })).toBe(3);
  expect(rankColumn.getValue({})).toBe("");
});

// ---------------------------------------------------------------------------
// buildExportFilename
// ---------------------------------------------------------------------------

test("buildExportFilename slugifies the entity name and appends the date", (): void => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-13T12:00:00.000Z"));
  try {
    expect(buildExportFilename("library")).toBe("the-space-library-2026-12-13.csv");
    expect(buildExportFilename("collection", "Favourites, 2026!")).toBe(
      "the-space-collection-favourites-2026-2026-12-13.csv"
    );
    // An entity name with no alphanumeric characters contributes no slug.
    expect(buildExportFilename("ranking", "???")).toBe("the-space-ranking-2026-12-13.csv");
  } finally {
    vi.useRealTimers();
  }
});

// ---------------------------------------------------------------------------
// downloadCsvFile
// ---------------------------------------------------------------------------

test("downloadCsvFile downloads a BOM-prefixed UTF-8 CSV", async (): Promise<void> => {
  const { createObjectURL, revokeObjectURL } = stubObjectURL();
  const clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation((): void => {});

  downloadCsvFile("test.csv", "a,b\r\n1,2");

  expect(createObjectURL).toHaveBeenCalledTimes(1);
  const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
  expect(blob.type).toBe("text/csv;charset=utf-8");
  expect(await readBlob(blob)).toBe("\uFEFFa,b\r\n1,2");
  expect(clickSpy).toHaveBeenCalledTimes(1);
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:stub");
  // The temporary anchor is cleaned up from the document.
  expect(document.querySelector("a[download]")).toBeNull();
});

// ---------------------------------------------------------------------------
// ExportCsvModal
// ---------------------------------------------------------------------------

/**
 * Renders the export modal into a fresh host.
 * @param props - Modal props (rows/columns/storageKey as needed)
 */
async function renderModal(
  props: Partial<React.ComponentProps<typeof ExportCsvModal>> = {}
): Promise<void> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <ExportCsvModal
        isOpen
        onClose={vi.fn()}
        title="Export Library"
        columns={ITEM_EXPORT_COLUMNS}
        rows={[makeRow()]}
        filename="test.csv"
        storageKey="space.export.columns.test"
        {...props}
      />
    );
  });
}

test("the modal offers every column, checked by default", async (): Promise<void> => {
  await renderModal({ rows: [makeRow(), makeRow()] });

  const checkboxes = [
    ...host!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];
  expect(checkboxes).toHaveLength(ITEM_EXPORT_COLUMNS.length);
  expect(checkboxes.every((checkbox) => checkbox.checked)).toBe(true);
  expect(host!.querySelector(".export-csv__count")?.textContent).toBe(
    "2 rows will be exported"
  );
});

test("Clear disables the export action; Select all re-enables it", async (): Promise<void> => {
  await renderModal();

  const exportButton = findButton("Export CSV");
  expect(exportButton?.disabled).toBe(false);

  await act(async (): Promise<void> => {
    findButton("Clear")?.click();
  });
  expect(exportButton?.disabled).toBe(true);
  expect(host!.querySelector(".export-csv__hint")?.textContent).toBe(
    "Select at least one column."
  );

  await act(async (): Promise<void> => {
    findButton("Select all")?.click();
  });
  expect(exportButton?.disabled).toBe(false);
});

test("an empty view disables the export action", async (): Promise<void> => {
  await renderModal({ rows: [] });

  expect(findButton("Export CSV")?.disabled).toBe(true);
  expect(host!.querySelector(".export-csv__hint")?.textContent).toBe(
    "Nothing to export — no rows match the current view."
  );
});

test("stale persisted selections are ignored", async (): Promise<void> => {
  window.localStorage.setItem(
    "space.export.columns.test",
    JSON.stringify(["removed-column"])
  );
  await renderModal();

  const checkboxes = [
    ...host!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];
  expect(checkboxes.every((checkbox) => !checkbox.checked)).toBe(true);
  expect(findButton("Export CSV")?.disabled).toBe(true);
});

test("unchecking columns persists the selection across remounts", async (): Promise<void> => {
  await renderModal({ rows: [makeRow()] });

  const firstTwo = [
    ...host!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ].slice(0, 2);
  await act(async (): Promise<void> => {
    firstTwo.forEach((checkbox) => checkbox.click());
  });

  expect(JSON.parse(window.localStorage.getItem("space.export.columns.test") ?? "[]")).toEqual(
    ITEM_EXPORT_COLUMNS.slice(2).map((column) => column.id)
  );

  // Remount: the stored selection is restored.
  await act(async (): Promise<void> => {
    root?.unmount();
  });
  root = createRoot(host!);
  await act(async (): Promise<void> => {
    root?.render(
      <ExportCsvModal
        isOpen
        onClose={vi.fn()}
        title="Export Library"
        columns={ITEM_EXPORT_COLUMNS}
        rows={[makeRow()]}
        filename="test.csv"
        storageKey="space.export.columns.test"
      />
    );
  });

  const checkboxes = [
    ...host!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
  ];
  expect(checkboxes[0]?.checked).toBe(false);
  expect(checkboxes[1]?.checked).toBe(false);
  expect(checkboxes[2]?.checked).toBe(true);
});

test("exporting downloads the selected columns and closes the modal", async (): Promise<void> => {
  const { createObjectURL } = stubObjectURL();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
    (): void => {}
  );
  const onClose = vi.fn();

  await renderModal({ onClose, rows: [makeRow()] });

  await act(async (): Promise<void> => {
    findButton("Export CSV")?.click();
  });

  expect(createObjectURL).toHaveBeenCalledTimes(1);
  const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
  const text = await readBlob(blob);
  const header = ITEM_EXPORT_COLUMNS.map((column) => column.label).join(",");
  const row = [
    "Dune",
    "Movie",
    "2021-10-22",
    "2021",
    "8",
    "Sci-Fi",
    "155",
    "Denis Villeneuve",
    "Legendary",
    "",
    "Watched",
    "2026-02-01",
    "2026-01-01",
    "1",
  ].join(",");
  expect(text).toBe(`\uFEFF${header}\r\n${row}`);
  expect(onClose).toHaveBeenCalledTimes(1);
});

// ---------------------------------------------------------------------------
// ExportMenu
// ---------------------------------------------------------------------------

/**
 * Renders the export menu dropdown into the shared host.
 * @param onCsv - Handler for the CSV item
 * @returns The rendered trigger button
 */
async function renderExportMenu(
  onCsv = vi.fn()
): Promise<HTMLButtonElement> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async (): Promise<void> => {
    root?.render(
      <ExportMenu
        items={[
          {
            id: "csv",
            icon: "fas fa-download",
            label: "Export CSV",
            onClick: onCsv,
          },
          {
            id: "print",
            icon: "fas fa-print",
            label: "Print export",
            onClick: vi.fn(),
          },
        ]}
      />
    );
  });
  const trigger = host.querySelector<HTMLButtonElement>(
    ".export-menu__trigger"
  );
  expect(trigger).not.toBeNull();
  return trigger as HTMLButtonElement;
}

test("the export menu dropdown opens, selects an item, and closes", async (): Promise<void> => {
  const onCsv = vi.fn();
  const trigger = await renderExportMenu(onCsv);
  expect(trigger.textContent).toContain("Export");
  expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");

  await act(async (): Promise<void> => {
    trigger.click();
  });
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  const items = [
    ...host!.querySelectorAll<HTMLButtonElement>(".export-menu__item"),
  ];
  expect(items.map((item) => item.textContent)).toEqual([
    "Export CSV",
    "Print export",
  ]);

  // Selecting an item invokes its handler and closes the menu.
  await act(async (): Promise<void> => {
    items[0]?.click();
  });
  expect(onCsv).toHaveBeenCalledTimes(1);
  expect(host!.querySelector(".export-menu__list")).toBeNull();
});

test("the export menu closes on Escape and on an outside click", async (): Promise<void> => {
  const trigger = await renderExportMenu();

  await act(async (): Promise<void> => {
    trigger.click();
  });
  expect(host!.querySelector(".export-menu__list")).not.toBeNull();

  await act(async (): Promise<void> => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
  expect(host!.querySelector(".export-menu__list")).toBeNull();

  await act(async (): Promise<void> => {
    trigger.click();
  });
  expect(host!.querySelector(".export-menu__list")).not.toBeNull();

  await act(async (): Promise<void> => {
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  });
  expect(host!.querySelector(".export-menu__list")).toBeNull();
});