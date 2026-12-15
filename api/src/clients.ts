import * as seerr from "./seerr.js";
import type { MediaIdentity, SeerrDetails } from "./seerr.js";

/**
 * Mutable seam over the Seerr client's network functions.
 *
 * ESM namespace exports are frozen, so `mock.method` cannot patch them the
 * way it patched the CJS `require("./seerr")` in the old Cloud Functions.
 * Tests reassign these properties instead, mirroring the original test style.
 */
export const clients: {
  fetchDetails: (identity: MediaIdentity) => Promise<SeerrDetails>;
  submitRequest: (identity: MediaIdentity, seasons?: number[]) => Promise<void>;
  deleteMediaFiles: (id: number) => Promise<void>;
} = {
  fetchDetails: (identity) => seerr.fetchDetails(identity),
  submitRequest: (identity, seasons) => seerr.submitRequest(identity, seasons),
  deleteMediaFiles: (id) => seerr.deleteMediaFiles(id),
};