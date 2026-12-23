import "server-only";

import type { NextRequest } from "next/server";

import { adminAuthService } from
  "@/modules/admin-auth/services/admin-auth.service";

import { ADMIN_AUTH_CONSTANTS } from
  "@/modules/admin-auth/constants/admin-auth.constants";

export async function authenticateAdmin(
  request: NextRequest,
) {
  const token = request.cookies.get(
    ADMIN_AUTH_CONSTANTS.SESSION_COOKIE_NAME,
  )?.value;

  if (!token) {
    return null;
  }

  const result =
    await adminAuthService.authenticateSession(token);

  if (!result) {
    return null;
  }

  return {
    id: result.account.id,
  };
}