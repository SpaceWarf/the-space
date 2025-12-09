/**
 * API-related constants
 * Timeouts, limits, and API configuration
 */

export const API_CONSTANTS = {
  /** Request timeout in milliseconds */
  REQUEST_TIMEOUT: 30000,
  /** Retry attempts for failed requests */
  MAX_RETRIES: 3,
  /** Delay between retries in milliseconds */
  RETRY_DELAY: 1000,
  /** Maximum items per page */
  MAX_ITEMS_PER_PAGE: 100,
  /** Search debounce delay in milliseconds */
  SEARCH_DEBOUNCE: 300,
} as const;

