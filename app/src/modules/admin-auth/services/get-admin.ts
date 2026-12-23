
import "server-only";

import { cookies } from "next/headers";

import {
  ADMIN_AUTH_CONSTANTS,
} from "@/modules/admin-auth/constants/admin-auth.constants";

import {
  adminAuthService,
} from "@/modules/admin-auth/services/admin-auth.service";

import type {
  AuthenticatedAdmin,
} from "@/modules/admin-auth/types/admin-auth.types";

/**
 * Retrieves the currently authenticated Bizkaar admin.
 *
 * Returns null when:
 * - No session cookie exists.
 * - The session is invalid, revoked, or expired.
 *
 * PostgreSQL remains authoritative through AdminAuthService.
 * Redis is used only as an authentication cache.
 */
export async function getAdmin(): Promise<AuthenticatedAdmin | null> {
  const cookieStore = await cookies();

  const sessionToken = cookieStore.get(
    ADMIN_AUTH_CONSTANTS.SESSION_COOKIE_NAME,
  )?.value;

  if (!sessionToken) {
    return null;
  }

  const authenticatedAdmin =
    await adminAuthService.authenticateSession(sessionToken);

  return authenticatedAdmin;
}
