import { auth } from "../config/firebase";

/**
 * Base URL for the self-hosted API. Same-origin by default: the Vite dev
 * proxy forwards `/api/*` to the local API server (stripping the prefix),
 * and the production Caddy proxy routes the API's paths directly. Set
 * `VITE_API_URL` when the API lives on a different origin — include any
 * path prefix the proxy expects (e.g. `https://api.example.com` when the
 * API serves unprefixed routes).
 */
const API_BASE: string = import.meta.env.VITE_API_URL ?? "";

/**
 * Error shape mirroring the Firebase HttpsError codes the API returns, so
 * existing error handling (`ErrorHandler`, toast messages) keeps working.
 */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

/**
 * Requests an API path with the current user's Firebase ID token attached.
 * Throws an `ApiError` carrying the server's `{ error: { code, message } }
 * envelope, so callers see the same shape they got from httpsCallable.
 */
async function request(path: string, init?: RequestInit): Promise<Response> {
  const user = auth.currentUser;
  const headers = new Headers(init?.headers);
  if (user) headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  if (init?.body !== undefined && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });

  if (!response.ok) {
    let code = "unknown";
    let message = "Request failed.";
    try {
      const body = (await response.clone().json()) as {
        error?: { code?: string; message?: string };
      };
      if (body.error) {
        code = body.error.code ?? code;
        message = body.error.message ?? message;
      }
    } catch {
      /* Non-JSON error body: keep the defaults. */
    }
    throw new ApiError(code, message, response.status);
  }

  return response;
}

/** Requests a JSON endpoint from the API and parses the response body. */
export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  return (await request(path, init)).json() as Promise<T>;
}

/** Requests a text endpoint from the API and reads the response body. */
export async function apiFetchText(
  path: string,
  init?: RequestInit,
): Promise<string> {
  return (await request(path, init)).text();
}