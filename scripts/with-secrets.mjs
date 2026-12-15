#!/usr/bin/env node
/**
 * Injects every configuration value the app reads from Firebase Secret
 * Manager, then spawns the requested command. All values — secrets and
 * non-secrets alike — live in Secret Manager (set once with
 * `firebase functions:secrets:set NAME`), so no .env files are needed
 * anywhere.
 *
 * Requirements: an authenticated Firebase CLI and an active project
 * (.firebaserc at the repo root). Locally that means `firebase login`;
 * on headless servers set GOOGLE_APPLICATION_CREDENTIALS to a service
 * account key file instead (no login needed). Missing or unreachable
 * secrets are skipped with a notice; plain environment variables still
 * win over Secret Manager values, so a deployment can override anything
 * via its process manager.
 *
 * Usage:
 *   node scripts/with-secrets.mjs                  # runs api/dist/index.js
 *   node scripts/with-secrets.mjs -- vite --open  # runs a custom command
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

/** Every configuration value the app reads, in one place. */
const SECRET_NAMES = [
  // API server
  "SEERR_API_URL",
  "SEERR_API_KEY",
  "SEERR_WEBHOOK_SECRET",
  "SONARR_API_URL",
  "SONARR_API_KEY",
  "FIREBASE_SERVICE_ACCOUNT",
  // Frontend (Vite exposes VITE_* from the process environment)
  "VITE_ENV_FIREBASE_API_KEY",
  "VITE_ENV_FIREBASE_AUTH_DOMAIN",
  "VITE_ENV_FIREBASE_PROJECT_ID",
  "VITE_ENV_FIREBASE_STORAGE_BUCKET",
  "VITE_ENV_FIREBASE_MESSAGING_SENDER_ID",
  "VITE_ENV_FIREBASE_APP_ID",
  "VITE_ENV_FIREBASE_MEASUREMENT_ID",
  "VITE_ENV_TMDB_ACCESS_TOKEN",
  "VITE_ENV_JELLYFIN_WEB_URL",
  "VITE_API_URL",
];

const firebaseCli = process.platform === "win32" ? "firebase.cmd" : "firebase";
let cliMissing = false;

/** Fetches one secret; resolves to undefined when unset or unavailable. */
function fetchSecret(name, attempts = 3) {
  return new Promise((resolve) => {
    const child = spawn(firebaseCli, ["functions:secrets:access", name], {
      shell: process.platform === "win32",
      stdio: ["ignore", "pipe", "ignore"],
    });
    let out = "";
    child.stdout.on("data", (chunk) => {
      out += chunk;
    });
    child.on("error", (err) => {
      if (err && err.code === "ENOENT") cliMissing = true;
      retry();
    });
    child.on("close", (code) => {
      if (code === 0 && out.trim()) resolve(out.trim());
      else retry();
    });
    // Concurrent CLI calls can transiently fail against Secret Manager;
    // retry a couple of times before giving up on a name.
    function retry() {
      if (attempts <= 1) resolve(undefined);
      else fetchSecret(name, attempts - 1).then(resolve);
    }
  });
}

const env = { ...process.env };
// Fetch with bounded concurrency: 16 simultaneous firebase CLI processes
// overload Secret Manager and fail unpredictably.
const fetched = new Array(SECRET_NAMES.length);
const queue = SECRET_NAMES.map((_, index) => index);
async function drainQueue() {
  while (queue.length > 0) {
    const index = queue.shift();
    fetched[index] = await fetchSecret(SECRET_NAMES[index]);
  }
}
await Promise.all([drainQueue(), drainQueue(), drainQueue(), drainQueue()]);
const missing = [];
for (const [index, name] of SECRET_NAMES.entries()) {
  const value = fetched[index];
  if (value) env[name] = value;
  else missing.push(name);
}
if (cliMissing)
  console.error(
    "[with-secrets] firebase CLI not found — install it (npm install -g firebase-tools) " +
      "and authenticate: `firebase login` locally, or GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json on headless servers.",
  );
if (missing.length > 0)
  console.error(`[with-secrets] not set (skipped): ${missing.join(", ")}`);

/** Resolves a local node_modules/.bin binary (vite, vitest, tsx) to its full path. */
function resolveLocalBin(name) {
  if (!name || /[\\/]/.test(name)) return name;
  const here = path.dirname(fileURLToPath(import.meta.url));
  const ext = process.platform === "win32" ? `${name}.cmd` : name;
  for (const rel of ["../node_modules/.bin", "../api/node_modules/.bin"]) {
    const candidate = path.resolve(here, rel, ext);
    if (existsSync(candidate)) return candidate;
  }
  return name;
}

const separator = process.argv.indexOf("--");
const custom = separator === -1 ? [] : process.argv.slice(separator + 1);
const command = custom.length
  ? [resolveLocalBin(custom[0]), ...custom.slice(1)]
  : [process.execPath, fileURLToPath(new URL("../api/dist/index.js", import.meta.url))];

const child = spawn(command[0], command.slice(1), {
  env,
  stdio: "inherit",
  // .cmd shims (vite, tsx, firebase) need a shell on Windows; POSIX resolves them directly.
  shell: process.platform === "win32" && custom.length > 0,
});

child.on("exit", (code, signal) => {
  process.exit(signal ? 1 : (code ?? 0));
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
