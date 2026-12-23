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


export async function GET(request: NextRequest) {
  try {
    const admin = await authenticateAdmin(request);

    if (!admin) {
      return NextResponse.json(
        errorResponse("Authentication required.", HTTP_STATUS.UNAUTHORIZED),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const unreadCount =
      await adminNotificationsService.getUnreadCount(admin.id);

    return NextResponse.json(
      successResponse(
        { unreadCount },
        "Unread count retrieved successfully.",
        HTTP_STATUS.OK,
      ),
      {
        status: HTTP_STATUS.OK,
        headers: { "Cache-Control": "no-store, private" },
      },
    );
  } catch (error) {
    console.error("[Admin Notifications Unread Count]", error);

    return NextResponse.json(
      errorResponse(
        "Unable to retrieve unread notification count.",
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ),
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
    );
  }
}