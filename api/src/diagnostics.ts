/**
 * Webhook body diagnostics, ported from `functions/index.js`
 * (`webhookBodyDiagnostic`). Produces a bounded, credential-redacted
 * description of a webhook body so rejected/ignored events can be diagnosed
 * from logs without ever logging secrets or raw payloads.
 */
const CREDENTIAL_KEY = /secret|token|password|authorization|api[_-]?key/i;

export interface BodyDiagnostic {
  bodyType: string;
  body: string;
  bodyTruncated: boolean;
}

/** Describes an unknown webhook body with credential fields redacted. */
export function webhookBodyDiagnostic(body: unknown): BodyDiagnostic {
  const bodyType = Buffer.isBuffer(body) ? "buffer" : typeof body;
  let value: unknown = Buffer.isBuffer(body)
    ? body.toString("utf8")
    : body;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      /* Preserve malformed payloads for diagnosis. */
    }
  }
  const text =
    (typeof value === "string"
      ? value
      : JSON.stringify(value, (_key, entry) =>
          CREDENTIAL_KEY.test(_key) ? "[REDACTED]" : entry,
        ) || "")
      .replace(
        /("[^"\n]*(?:secret|token|password|authorization|api[_-]?key)[^"\n]*"\s*:\s*)"[^"\n]*"/gi,
        '$1"[REDACTED]"',
      )
      .replace(/Bearer\s+[^\s"\\]+/gi, "Bearer [REDACTED]");
  return { bodyType, body: text.slice(0, 4096), bodyTruncated: text.length > 4096 };
}