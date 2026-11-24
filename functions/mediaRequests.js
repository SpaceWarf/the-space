const { HttpsError } = require("firebase-functions/v2/https");
const seerr = require("./seerr");
const logger = require("firebase-functions/logger");
/** @typedef {import('firebase-admin/firestore').Firestore} Firestore */
/** @typedef {{mediaType:'movie'|'tv',tmdbId:number}} MediaIdentity */
/** @param {Firestore} db @param {MediaIdentity} identity @returns {Promise<void>} */
async function completeAvailability(db, identity) {
  logger.info("Availability metadata lookup started", identity);
  const detail = await seerr.fetchDetails(identity);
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
/** @param {Firestore} db @param {string} uid @param {MediaIdentity} identity @returns {Promise<object>} */
async function requestMedia(db, uid, identity) {
  seerr.validateIdentity(identity);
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
  const detail = await seerr.fetchDetails(identity);
  const media = detail.media;
  if (media?.status === "blocklisted") {
    if (newIntent) await updatePending(db, subscription, "cancelled");
    throw new HttpsError(
      "failed-precondition",
      "This media is blocklisted in Seerr.",
    );
  }
  if (media && ["available", "partial"].includes(media.status)) {
    await completeAvailability(db, identity);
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
    if (current.data()?.leaseUntil > Date.now()) return false;
    tx.set(operation, { leaseUntil: Date.now() + 60000, state: "submitting" });
    return true;
  });
  if (!acquired) {
    await updatePending(db, subscription, "reconciling");
    return { outcome: "reconciling", media };
  }
  const currentMedia = (await seerr.fetchDetails(identity)).media;
  if (currentMedia?.status === "blocklisted") {
    if (newIntent) await updatePending(db, subscription, "cancelled");
    await operation.set({ state: "rejected", leaseUntil: 0 });
    throw new HttpsError(
      "failed-precondition",
      "This media is blocklisted in Seerr.",
    );
  }
  if (currentMedia && ["available", "partial"].includes(currentMedia.status)) {
    await completeAvailability(db, identity);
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
    await seerr.submitRequest(identity);
  } catch (error) {
    const definite =
      error.response?.status >= 400 && error.response.status < 500;
    if (!definite || newIntent)
      await updatePending(
        db,
        subscription,
        definite ? "cancelled" : "reconciling",
      );
    if (definite) {
      await operation.set({ leaseUntil: 0, state: "rejected" });
      throw new HttpsError(
        "failed-precondition",
        "Seerr rejected the request. Refresh before retrying.",
      );
    }
    await operation.set({ state: "reconciling" }, { merge: true });
    return { outcome: "reconciling", media };
  }
  await updatePending(db, subscription, "active");
  let refreshed = null;
  try {
    refreshed = (await seerr.fetchDetails(identity)).media;
    if (refreshed && ["available", "partial"].includes(refreshed.status))
      await completeAvailability(db, identity);
  } catch {
    /* The accepted request remains active when a refresh fails. */
  }
  await operation.set({ state: "submitted" }, { merge: true });
  return { outcome: "submitted", media: refreshed };
}
/** @param {Firestore} db @param {import('firebase-admin/firestore').DocumentReference} ref @param {string} state @returns {Promise<void>} */
async function updatePending(db, ref, state) {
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
/** @param {unknown} body @returns {MediaIdentity|null} */
function parseAvailabilityEvent(body) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    typeof body.notificationType !== "string"
  )
    throw new Error("Invalid webhook.");
  if (body.notificationType !== "ItemAdded") return null;
  if (!["Movie", "Series"].includes(body.mediaType)) return null;
  if (typeof body.tmdbId !== "string" || !/^[1-9]\d*$/.test(body.tmdbId))
    throw new Error("Invalid media ID.");
  return seerr.validateIdentity({
    mediaType: body.mediaType === "Movie" ? "movie" : "tv",
    tmdbId: Number(body.tmdbId),
  });
}
/** @param {Firestore} db @param {string} uid @param {object} input @returns {Promise<object>} */
async function deleteMedia(db, uid, input) {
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
        ].includes(k),
    )
  )
    throw new HttpsError("invalid-argument", "Invalid deletion input.");
  const identity = seerr.validateIdentity({
    mediaType: input.mediaType,
    tmdbId: input.tmdbId,
  });
  if (
    !["library", "collection", "orphan"].includes(input.purpose) ||
    (input.removeLibraryItem !== undefined &&
      typeof input.removeLibraryItem !== "boolean")
  )
    throw new HttpsError("invalid-argument", "Invalid deletion purpose.");
  if (
    input.purpose !== "library" &&
    (input.libraryItemId !== undefined || input.removeLibraryItem !== undefined)
  )
    throw new HttpsError("invalid-argument", "Invalid library operation.");
  let itemRef;
  if (input.purpose === "library") {
    if (
      typeof input.libraryItemId !== "string" ||
      !input.libraryItemId ||
      input.libraryItemId.includes("/")
    )
      throw new HttpsError("invalid-argument", "Invalid library item.");
    itemRef = db.collection("items").doc(input.libraryItemId);
    const item = (await itemRef.get()).data();
    if (
      !item ||
      item.deleted ||
      item.userId !== uid ||
      item.tmdbId !== identity.tmdbId ||
      item.mediaType !== identity.mediaType
    )
      throw new HttpsError(
        "permission-denied",
        "This library item does not belong to you.",
      );
  }
  if (
    input.purpose === "orphan" &&
    (await db.collection("users").doc(uid).get()).data()?.role !== "admin"
  )
    throw new HttpsError("permission-denied", "Administrator access required.");
  const locks = await db
    .collection("item_delete_locks")
    .where("tmdbId", "==", identity.tmdbId)
    .where("deleted", "==", false)
    .get();
  if (locks.docs.some((doc) => doc.data().adminLocked))
    throw new HttpsError("failed-precondition", "This media is admin-locked.");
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
        ["to_watch", "watching"].includes(item.status) &&
        (input.purpose === "orphan" || item.userId !== uid)
      );
    })
  )
    throw new HttpsError(
      "failed-precondition",
      "This media is actively kept by another library.",
    );
  const detail = await seerr.fetchDetails(identity);
  if (!detail.managed || !detail.media)
    throw new HttpsError(
      "failed-precondition",
      "Seerr cannot manage this downloaded media.",
    );
  await seerr.deleteMediaFiles(detail.media.id);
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
    if (input.removeLibraryItem)
      await db.runTransaction(async (tx) => {
        const current = await tx.get(itemRef);
        const lockSnapshots = [];
        for (const lock of locks.docs)
          lockSnapshots.push(await tx.get(lock.ref));
        const item = current.data();
        if (!item || item.deleted) return;
        if (item.userId !== uid) throw new Error("Ownership changed.");
        tx.update(itemRef, { deleted: true, updatedAt: new Date() });
        if (["to_watch", "watching"].includes(item.status))
          for (const lock of lockSnapshots)
            tx.update(lock.ref, {
              count: Math.max(0, (lock.data().count || 0) - 1),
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
module.exports = {
  requestMedia,
  completeAvailability,
  parseAvailabilityEvent,
  deleteMedia,
};
