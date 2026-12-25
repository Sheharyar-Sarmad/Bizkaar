import "server-only";

import type { NextRequest } from "next/server";

import { adminAuthService } from
  "@/modules/admin-auth/services/admin-auth.service";

import { ADMIN_AUTH_CONSTANTS } from
  "@/modules/admin-auth/constants/admin-auth.constants";

export interface AuthenticatedPlatformAdmin {
  accountId: string;
}

/**
 * Validates the Bizkaar Platform Admin application session.
 *
 * PostgreSQL remains authoritative through AdminAuthService,
 * with Redis used internally for session caching.
 */
export async function authenticatePlatformAdmin(
  request: NextRequest,
): Promise<AuthenticatedPlatformAdmin | null> {
  const token = request.cookies.get(
    ADMIN_AUTH_CONSTANTS.SESSION_COOKIE_NAME,
  )?.value;

  if (!token) {
    return null;
  }

  const authenticatedAdmin =
    await adminAuthService.authenticateSession(token);

  if (!authenticatedAdmin) {
    return null;
  }

  return {
    accountId: authenticatedAdmin.account.id,
  };
}
