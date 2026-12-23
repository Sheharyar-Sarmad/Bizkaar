import "server-only";

import { NextRequest, NextResponse } from "next/server";

import {
  errorResponse,
  successResponse,
  HTTP_STATUS,
} from "@/lib/api";

import { adminNotificationsService } from
  "@/modules/admin-notifications";

import { authenticateAdmin } from
  "@/modules/admin-notifications/infrastructure/admin-notifications-auth";


export async function PATCH(request: NextRequest) {
  try {
    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        errorResponse("Authentication required.", HTTP_STATUS.UNAUTHORIZED),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const result =
      await adminNotificationsService.markAllAsRead(admin.id);

    return NextResponse.json(
      successResponse(
        result,
        "All notifications marked as read.",
        HTTP_STATUS.OK,
      ),
      { status: HTTP_STATUS.OK },
    );
  } catch (error) {
    console.error("[Admin Notifications Read All]", error);

    return NextResponse.json(
      errorResponse(
        "Unable to mark notifications as read.",
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ),
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
    );
  }
}