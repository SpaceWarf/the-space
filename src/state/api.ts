/**
 * Configuration options for the API service
 */
export interface ApiConfig {
  baseURL: string;
  timeout?: number;
  headers?: Record<string, string>;
  token?: string;
  apiKey?: string;
}

/**
 * Generic API response wrapper
 */
export interface ApiResponse<T> {
  data: T;
  status: number;
  message?: string;
}

/**
 * API Error structure
 */
export interface ApiError {
  message: string;
  status?: number;
  data?: unknown;
}
