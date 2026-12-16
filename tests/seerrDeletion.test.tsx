// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import { DeleteConfirmModal } from "../src/components/delete-confirm-modal/DeleteConfirmModal";
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
window.scrollTo = vi.fn();
test("TV physical deletion warns about the whole series even for one season", async (): Promise<void> => {
  const container: HTMLDivElement = document.createElement("div");
  const root = createRoot(container);
  await act(async (): Promise<void> => root.render(<DeleteConfirmModal isOpen itemTitle="Example" hasDownloadedFiles itemMediaType="tv" onClose={(): void => {}} onDeleteFiles={async (): Promise<void> => {}} onDeleteFromLibrary={async (): Promise<void> => {}} onDeleteBoth={async (): Promise<void> => {}} />));
  expect(container.textContent).toMatch(/all seasons/i);
  await act(async (): Promise<void> => root.unmount());
});
test("season-scoped TV deletion warns only about that season", async (): Promise<void> => {
  const container: HTMLDivElement = document.createElement("div");
  const root = createRoot(container);
  await act(async (): Promise<void> => root.render(<DeleteConfirmModal isOpen itemTitle="Example" hasDownloadedFiles itemMediaType="tv" itemSeasonNumber={2} onClose={(): void => {}} onDeleteFiles={async (): Promise<void> => {}} onDeleteFromLibrary={async (): Promise<void> => {}} onDeleteBoth={async (): Promise<void> => {}} />));
  expect(container.textContent).toMatch(/Season 2/i);
  expect(container.textContent).not.toMatch(/all seasons/i);
  await act(async (): Promise<void> => root.unmount());
});
test("stale acquisition hides physical deletion while library removal stays usable", async (): Promise<void> => {
  const container = document.createElement("div");
  const root = createRoot(container);
  const library = vi.fn(async (): Promise<void> => {});
  const files = vi.fn(async (): Promise<void> => {});
  await act(async (): Promise<void> => root.render(<DeleteConfirmModal isOpen itemTitle="Example" hasDownloadedFiles={false} onClose={(): void => {}} onDeleteFiles={files} onDeleteFromLibrary={library} onDeleteBoth={files} />));
  expect(container.textContent).not.toContain("Delete Downloaded Files");
  await act(async (): Promise<void> => { Array.from(container.querySelectorAll<HTMLButtonElement>("button")).find((button): boolean => button.textContent?.trim() === "Confirm")?.click(); });
  expect(library).toHaveBeenCalledOnce();
  expect(files).not.toHaveBeenCalled();
  await act(async (): Promise<void> => root.unmount());
});
