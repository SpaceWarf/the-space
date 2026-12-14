import type { ExportMenuItem } from "./ExportMenu";

/**
 * The "Print" action shared by the export dropdowns (025).
 *
 * Opens the browser's print dialog; the print stylesheet
 * (`src/styles/_print.scss`) hides the app chrome in print media so only
 * the minimal title line and the item grid reach the paper.
 *
 * @returns The menu item to append to an {@link ExportMenuItem} list
 */
export function printAction(): ExportMenuItem {
  return {
    id: "print",
    icon: "fas fa-print",
    label: "Print",
    onClick: (): void => {
      window.print();
    },
  };
}