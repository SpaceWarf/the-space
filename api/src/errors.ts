/**
 * Error codes mirroring the Firebase HttpsError codes the frontend already
 * handles, so `src/utils/errorHandler.ts` keeps working unchanged.
 */
export type ApiErrorCode =
  | "unauthenticated"
  | "invalid-argument"
  | "permission-denied"
  | "failed-precondition"
  | "unavailable";

/** HTTP status used for each error code on the wire. */
const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  unauthenticated: 401,
  "invalid-argument": 400,
  "permission-denied": 403,
  "failed-precondition": 412,
  unavailable: 503,
};

/**
 * The single error shape the API returns: `{ error: { code, message } }`.
 * Thrown as an Error subclass carrying `code` and `status` so Fastify's
 * error handler can map it to the envelope and status code.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;

  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
  }
}

/** The wire envelope shape, shared with the frontend's expectations. */
export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string };
}

/** Builds the wire envelope for an ApiError (used by tests and the handler). */
export function errorBody(err: ApiError): ApiErrorBody {
  return { error: { code: err.code, message: err.message } };
}