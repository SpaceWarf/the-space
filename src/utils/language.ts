/**
 * Language utility functions
 */

/**
 * Formats a language code to its full language name
 * @param languageCode - ISO 639-1 language code (e.g., "en", "fr", "es")
 * @returns Full language name (e.g., "English", "French", "Spanish") or the uppercase code if conversion fails
 */
export function formatLanguage(languageCode: string | null | undefined): string {
  if (!languageCode) {
    return "N/A";
  }
  try {
    const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
    return languageNames.of(languageCode) || languageCode.toUpperCase();
  } catch {
    return languageCode.toUpperCase();
  }
}

