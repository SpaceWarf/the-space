import { getAuth } from "firebase-admin/auth";
import { ApiError } from "./errors.js";

/**
 * Verifies a Firebase ID token from the `Authorization: Bearer <token>`
 * header and returns the caller's uid. Throws `unauthenticated` when the
 * token is missing, malformed, or invalid.
 */
export async function verifyAuthHeader(header: string | undefined): Promise<string> {
  if (!header || !header.startsWith("Bearer "))
    throw new ApiError("unauthenticated", "Sign in first.");
  const token = header.slice("Bearer ".length).trim();
  if (!token) throw new ApiError("unauthenticated", "Sign in first.");
  try {
    const decoded = await getAuth().verifyIdToken(token);
    if (!decoded.uid) throw new ApiError("unauthenticated", "Sign in first.");
    return decoded.uid;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError("unauthenticated", "Sign in first.");
  }
}