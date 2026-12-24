import "server-only";

import { NextRequest, NextResponse } from "next/server";

import {
  errorResponse,
  successResponse,
  HTTP_STATUS,
  HTTP_HEADERS,
} from "@/lib/api";

import {
  platformAdminDashboardService,
} from "@/modules/platform-admin-dashboard";

import {
  authenticateAdmin,
} from "@/modules/admin-notifications/infrastructure/admin-notifications-auth";

function handleError(error: unknown) {
  console.error("[Platform Admin Dashboard Overview]", error);

  return NextResponse.json(
    errorResponse(
      "Unable to retrieve dashboard overview.",
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
    ),
    { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
  );
}

export async function GET(request: NextRequest) {
  try {
    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        errorResponse(
          "Authentication required.",
          HTTP_STATUS.UNAUTHORIZED,
        ),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const result =
      await platformAdminDashboardService.getOverview();

    return NextResponse.json(
      successResponse(
        result,
        "Dashboard overview retrieved successfully.",
        HTTP_STATUS.OK,
      ),
      {
        status: HTTP_STATUS.OK,
        headers: {
          [HTTP_HEADERS.CACHE_CONTROL]: "no-store, private",
        },
      },
    );
  } catch (error) {
    return handleError(error);
  }
}