/**
 * Firestore-backed media request lifecycle, ported from the
 * `functions/mediaRequests.js` Cloud Function module. The Firestore handle is
 * injected so tests can use an in-memory fake; Seerr network calls go through
 * the `clients` seam (`api/src/clients.ts`) so tests can swap them.
 */
import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { ApiError } from "./errors.js";
import { clients } from "./clients.js";
import * as seerr from "./seerr.js";

export interface Logger {
  info: (message: string, context?: object) => void;
  warn: (message: string, context?: object) => void;
  error: (message: string, context?: object) => void;
}

export interface MediaIdentity {
  mediaType: "movie" | "tv";
  tmdbId: number;
}

export interface DeleteMediaInput {
  mediaType: "movie" | "tv";
  tmdbId: number;
  purpose: "library" | "collection";
  libraryItemId?: string;
  removeLibraryItem?: boolean;
  seasons?: number[];
}

/** Creates the availability notification + completes subscriptions transactionally. */
export async function completeAvailability(
  db: Firestore,
  identity: MediaIdentity,
  logger: Logger,
): Promise<void> {
  logger.info("Availability metadata lookup started", identity);
  const detail = await clients.fetchDetails(identity);
  logger.info("Availability metadata lookup completed", identity);
  const subscribers = await db
    .collection("import_requests")
    .where("tmdbId", "==", identity.tmdbId)
    .where("mediaType", "==", identity.mediaType)
    .where("deleted", "==", false)
    .get();
  logger.info("Availability subscribers found", {
    ...identity,
    subscriberCount: subscribers.docs.length,
  });
  for (const subscriber of subscribers.docs) {
    const created = await db.runTransaction(async (tx) => {
      const current = await tx.get(subscriber.ref);
      const data = current.data();
      if (!data || data.deleted || !data.userId || data.state === "cancelled")
        return false;
      const id = `seerr_${subscriber.id}_${data.generation || 1}`;
      const now = new Date();
      tx.set(db.collection("notifications").doc(id), {
        id,
        userId: data.userId,
        type: "import",
        read: false,
        dismissed: false,
        importData: {
          ...identity,
          title: detail.title,
          year: detail.year,
          service: "seerr",
        },
        message: `${detail.title} is available on the server`,
        createdAt: now,
        updatedAt: now,
        deleted: false,
      });
      tx.update(subscriber.ref, {
        state: "completed",
        deleted: true,
        updatedAt: now,
      });
      return true;
    });
    logger.info(
      created
        ? "Availability notification created"
        : "Availability subscription skipped",
      identity,
    );
  }
}

/**
 * Normalizes the optional seasons argument of a request or deletion.
 *
 * Returns undefined for show-level operations (no seasons, or a movie), and a
 * sorted, de-duplicated list for TV season-scoped operations. Malformed lists
 * and seasons on movies are rejected as invalid arguments.
 */
function normalizeSeasons(
  seasons: number[] | undefined,
  mediaType: "movie" | "tv",
): number[] | undefined {
  if (seasons === undefined) return undefined;
  if (
    !Array.isArray(seasons) ||
    seasons.some((season) => !Number.isSafeInteger(season) || season < 0)
  )
    throw new ApiError("invalid-argument", "Invalid season list.");
  if (seasons.length === 0) return undefined;
  if (mediaType !== "tv")
    throw new ApiError("invalid-argument", "Seasons apply to TV requests only.");
  return [...new Set(seasons)].sort((a, b) => a - b);
}

/** Records the user's request intent and submits it to Seerr, reconciling as needed. */
export async function requestMedia(
  db: Firestore,
  uid: string,
  identity: MediaIdentity,
  seasons?: number[],
): Promise<{ outcome: string; media: seerr.SeerrMedia | null }> {
  seerr.validateIdentity(identity);
  // Season-scoped TV requests bypass the "already available" short-circuits
  // below so the request reaches Seerr with the requested seasons; Seerr is
  // the arbiter of duplicates. Show-level requests keep the existing behavior.
  const requestedSeasons = normalizeSeasons(seasons, identity.mediaType);
  const seasonScoped = requestedSeasons !== undefined;
  const subscription = db
    .collection("import_requests")
    .doc(`${uid}_${identity.mediaType}_${identity.tmdbId}`);
  const operation = db
    .collection("media_request_operations")
    .doc(`${identity.mediaType}_${identity.tmdbId}`);
  const newIntent = await db.runTransaction(async (tx) => {
    const previous = await tx.get(subscription);
    const data = previous.data();
    if (data && !data.deleted) return false;
    tx.set(subscription, {
      ...identity,
      userId: uid,
      generation: (data?.generation || 0) + 1,
      state: "submitting",
      deleted: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return true;
  });
  const detail = await clients.fetchDetails(identity);
  const media = detail.media;
  if (media?.status === "blocklisted") {
    if (newIntent) await updatePending(db, subscription, "cancelled");
    throw new ApiError(
      "failed-precondition",
      "This media is blocklisted in Seerr.",
    );
  }
  if (media && !seasonScoped && ["available", "partial"].includes(media.status)) {
    await completeAvailability(db, identity, consoleLogger);
    return { outcome: "available", media };
  }
  if (
    media &&
    ["pending", "processing"].includes(media.status) &&
    media.requests.some((r) => ["pending", "approved"].includes(r.status))
  ) {
    await updatePending(db, subscription, "active");
    return { outcome: "existing", media };
  }
  const acquired = await db.runTransaction(async (tx) => {
    const current = await tx.get(operation);
    const leaseUntil = current.data()?.leaseUntil;
    if (leaseUntil > Date.now()) return false;
    tx.set(operation, { leaseUntil: Date.now() + 60000, state: "submitting" });
    return true;
  });
  if (!acquired) {
    await updatePending(db, subscription, "reconciling");
    return { outcome: "reconciling", media };
  }
  const currentMedia = (await clients.fetchDetails(identity)).media;
  if (currentMedia?.status === "blocklisted") {
    if (newIntent) await updatePending(db, subscription, "cancelled");
    await operation.set({ state: "rejected", leaseUntil: 0 });
    throw new ApiError(
      "failed-precondition",
      "This media is blocklisted in Seerr.",
    );
  }
  if (
    currentMedia &&
    !seasonScoped &&
    ["available", "partial"].includes(currentMedia.status)
  ) {
    await completeAvailability(db, identity, consoleLogger);
    await operation.set({ state: "submitted" }, { merge: true });
    return { outcome: "available", media: currentMedia };
  }
  if (
    currentMedia &&
    ["pending", "processing"].includes(currentMedia.status) &&
    currentMedia.requests.some((r) =>
      ["pending", "approved"].includes(r.status),
    )
  ) {
    await updatePending(db, subscription, "active");
    await operation.set({ state: "submitted" }, { merge: true });
    return { outcome: "existing", media: currentMedia };
  }
  try {
    await clients.submitRequest(identity, requestedSeasons);
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response
      ?.status;
    const definite = status !== undefined && status >= 400 && status < 500;
    if (!definite || newIntent)
      await updatePending(
        db,
        subscription,
        definite ? "cancelled" : "reconciling",
      );
    if (definite) {
      await operation.set({ leaseUntil: 0, state: "rejected" });
      throw new ApiError(
        "failed-precondition",
        "Seerr rejected the request. Refresh before retrying.",
      );
    }
    await operation.set({ state: "reconciling" }, { merge: true });
    return { outcome: "reconciling", media };
  }
  await updatePending(db, subscription, "active");
  let refreshed: seerr.SeerrMedia | null = null;
  try {
    refreshed = (await clients.fetchDetails(identity)).media;
    if (refreshed && ["available", "partial"].includes(refreshed.status))
      await completeAvailability(db, identity, consoleLogger);
  } catch {
    /* The accepted request remains active when a refresh fails. */
  }
  await operation.set({ state: "submitted" }, { merge: true });
  return { outcome: "submitted", media: refreshed };
}

async function updatePending(
  db: Firestore,
  ref: DocumentReference,
  state: string,
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const current = await tx.get(ref);
    if (current.data()?.deleted) return;
    tx.update(ref, {
      state,
      deleted: state === "cancelled",
      updatedAt: new Date(),
    });
  });
}

/** Parses a Seerr availability webhook body into a media identity, or null when ignored. */
export function parseAvailabilityEvent(body: unknown): MediaIdentity | null {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    typeof (body as { notificationType?: unknown }).notificationType !==
      "string"
  )
    throw new Error("Invalid webhook.");
  if ((body as { notificationType: string }).notificationType !== "ItemAdded")
    return null;
  const mediaType = (body as { mediaType?: unknown }).mediaType;
  if (!["movie", "tv"].includes(mediaType as string)) return null;
  const tmdbId = (body as { tmdbId?: unknown }).tmdbId;
  if (typeof tmdbId !== "string" || !/^[1-9]\d*$/.test(tmdbId))
    throw new Error("Invalid media ID.");
  return seerr.validateIdentity({
    mediaType: mediaType as "movie" | "tv",
    tmdbId: Number(tmdbId),
  });
}

/** Deletes media files (and optionally the library item) with lock and ownership checks. */
export async function deleteMedia(
  db: Firestore,
  uid: string,
  input: DeleteMediaInput,
): Promise<{
  filesDeleted: true;
  libraryItemDeleted: boolean;
  error: string | null;
}> {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some(
      (k) =>
        ![
          "mediaType",
          "tmdbId",
          "purpose",
          "libraryItemId",
          "removeLibraryItem",
          "seasons",
        ].includes(k),
    )
  )
    throw new ApiError("invalid-argument", "Invalid deletion input.");
  const identity = seerr.validateIdentity({
    mediaType: input.mediaType,
    tmdbId: input.tmdbId,
  });
  if (
    !["library", "collection"].includes(input.purpose) ||
    (input.removeLibraryItem !== undefined &&
      typeof input.removeLibraryItem !== "boolean")
  )
    throw new ApiError("invalid-argument", "Invalid deletion purpose.");
  if (
    input.purpose !== "library" &&
    (input.libraryItemId !== undefined || input.removeLibraryItem !== undefined)
  )
    throw new ApiError("invalid-argument", "Invalid library operation.");
  // Season-scoped TV deletions go straight to Sonarr (unmonitor + delete the
  // season's files); Seerr's delete endpoint is all-files-only and must not be
  // called for them. Ownership, lock, and other-user checks below are shared.
  const seasons = normalizeSeasons(input.seasons, identity.mediaType);
  let itemRef: DocumentReference | undefined;
  if (input.purpose === "library") {
    if (
      typeof input.libraryItemId !== "string" ||
      !input.libraryItemId ||
      input.libraryItemId.includes("/")
    )
      throw new ApiError("invalid-argument", "Invalid library item.");
    itemRef = db.collection("items").doc(input.libraryItemId);
    const item = (await itemRef.get()).data();
    if (
      !item ||
      item.deleted ||
      item.userId !== uid ||
      item.tmdbId !== identity.tmdbId ||
      item.mediaType !== identity.mediaType
    )
      throw new ApiError(
        "permission-denied",
        "This library item does not belong to you.",
      );
  }
  const locks = await db
    .collection("item_delete_locks")
    .where("tmdbId", "==", identity.tmdbId)
    .where("deleted", "==", false)
    .get();
  if (locks.docs.some((doc) => doc.data().adminLocked))
    throw new ApiError("failed-precondition", "This media is admin-locked.");
  const library = await db
    .collection("items")
    .where("tmdbId", "==", identity.tmdbId)
    .where("deleted", "==", false)
    .get();
  if (
    library.docs.some((doc) => {
      const item = doc.data();
      return (
        item.mediaType === identity.mediaType &&
        ["to_watch", "watching"].includes(item.status as string) &&
        item.userId !== uid
      );
    })
  )
    throw new ApiError(
      "failed-precondition",
      "This media is actively kept by another library.",
    );
  const detail = await clients.fetchDetails(identity);
  if (!detail.media)
    throw new ApiError(
      "failed-precondition",
      "This media is not available in Seerr.",
    );
  if (seasons) {
    await clients.deleteSeasonFiles(identity.tmdbId, seasons);
    // Season deletes bypass Seerr (the API talks to Sonarr directly), so ask
    // Seerr to refresh its state right away instead of waiting for its next
    // scheduled scans. Best-effort: the deletion itself already succeeded.
    try {
      await clients.triggerSeerrRefresh();
    } catch (error) {
      consoleLogger.error("Seerr refresh trigger failed", { error });
    }
  } else await clients.deleteMediaFiles(detail.media.id);
  try {
    const intents = await db
      .collection("import_requests")
      .where("tmdbId", "==", identity.tmdbId)
      .where("mediaType", "==", identity.mediaType)
      .where("deleted", "==", false)
      .get();
    for (const intent of intents.docs)
      await intent.ref.update({
        state: "cancelled",
        deleted: true,
        updatedAt: new Date(),
      });
    if (input.removeLibraryItem && itemRef)
      await db.runTransaction(async (tx) => {
        const current = await tx.get(itemRef as DocumentReference);
        const lockSnapshots: {
          ref: DocumentReference;
          data(): Record<string, unknown> | undefined;
        }[] = [];
        for (const lock of locks.docs)
          lockSnapshots.push(await tx.get(lock.ref));
        const item = current.data();
        if (!item || item.deleted) return;
        if (item.userId !== uid) throw new Error("Ownership changed.");
        tx.update(itemRef as DocumentReference, {
          deleted: true,
          updatedAt: new Date(),
        });
        if (["to_watch", "watching"].includes(item.status as string))
          for (const lock of lockSnapshots)
            tx.update(lock.ref, {
              count: Math.max(0, (lock.data()?.count as number) || 0) - 1,
              updatedAt: new Date(),
            });
      });
    return {
      filesDeleted: true,
      libraryItemDeleted: !!input.removeLibraryItem,
      error: null,
    };
  } catch {
    return {
      filesDeleted: true,
      libraryItemDeleted: false,
      error:
        "Downloaded media was deleted, but library cleanup failed. Refresh and retry library removal.",
    };
  }
}

/** Console logger used internally; the route layer injects its own logger. */
export const consoleLogger: Logger = {
  info: (message, context) => console.log(message, context ?? ""),
  warn: (message, context) => console.warn(message, context ?? ""),
  error: (message, context) => console.error(message, context ?? ""),
};