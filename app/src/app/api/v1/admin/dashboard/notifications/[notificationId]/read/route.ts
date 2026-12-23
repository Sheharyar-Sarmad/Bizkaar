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


interface RouteContext {
  params: Promise<{ notificationId: string }>;
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        errorResponse("Authentication required.", HTTP_STATUS.UNAUTHORIZED),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const { notificationId } = await context.params;

    const result = await adminNotificationsService.markAsRead(
      admin.id,
      notificationId,
    );

    return NextResponse.json(
      successResponse(
        result,
        "Notification marked as read.",
        HTTP_STATUS.OK,
      ),
      { status: HTTP_STATUS.OK },
    );
  } catch (error) {
    console.error("[Admin Notification Mark Read]", error);

    const isNotFound =
      error instanceof Error &&
      error.name === "AdminNotificationNotFoundError";

    return NextResponse.json(
      errorResponse(
        isNotFound ? "Notification was not found." : "Unable to update notification.",
        isNotFound ? HTTP_STATUS.NOT_FOUND : HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ),
      {
        status: isNotFound
          ? HTTP_STATUS.NOT_FOUND
          : HTTP_STATUS.INTERNAL_SERVER_ERROR,
      },
    );
  }
}