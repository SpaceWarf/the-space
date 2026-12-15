import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mock } from "node:test";
import { webhookBodyDiagnostic } from "../src/diagnostics";

afterEach(() => mock.restoreAll());

describe("webhook body diagnostics", () => {
  test("redacts credential fields from object bodies", () => {
    const diagnostic = webhookBodyDiagnostic({
      notificationType: "ItemAdded",
      mediaType: "movie",
      tmdbId: "",
      nested: { apiKey: "private-key" },
    });
    assert.equal(diagnostic.bodyType, "object");
    assert.ok(diagnostic.body.includes('"tmdbId":""'));
    assert.ok(diagnostic.body.includes("[REDACTED]"));
    assert.equal(diagnostic.body.includes("private-key"), false);
  });

  test("parses JSON-string bodies before redacting", () => {
    const diagnostic = webhookBodyDiagnostic(
      JSON.stringify({ notificationType: "ItemAdded", token: "private-token" }),
    );
    assert.equal(diagnostic.bodyType, "string");
    assert.ok(diagnostic.body.includes('"notificationType":"ItemAdded"'));
    assert.equal(diagnostic.body.includes("private-token"), false);
  });

  test("preserves malformed payloads bounded and redacted", () => {
    const diagnostic = webhookBodyDiagnostic(
      Buffer.from("not json " + "x".repeat(5000)),
    );
    assert.equal(diagnostic.bodyType, "buffer");
    assert.ok(diagnostic.body.startsWith("not json "));
    assert.ok(diagnostic.body.length <= 4096);
    assert.equal(diagnostic.bodyTruncated, true);
  });

  test("redacts Bearer tokens in raw text", () => {
    const diagnostic = webhookBodyDiagnostic("Authorization: Bearer private-token");
    assert.equal(diagnostic.body.includes("private-token"), false);
    assert.ok(diagnostic.body.includes("Bearer [REDACTED]"));
  });
});