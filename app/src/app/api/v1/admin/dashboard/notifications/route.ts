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

    const params = request.nextUrl.searchParams;

    const page = Number(params.get("page") ?? "1");
    const limit = Number(params.get("limit") ?? "20");
    const unreadOnly = params.get("unreadOnly") === "true";

    const result = await adminNotificationsService.list(
      admin.id,
      { page, limit, unreadOnly },
    );

    return NextResponse.json(
      successResponse(
        result,
        "Notifications retrieved successfully.",
        HTTP_STATUS.OK,
      ),
      {
        status: HTTP_STATUS.OK,
        headers: {
          "Cache-Control": "no-store, private",
        },
      },
    );
  } catch (error) {
    console.error("[Admin Notifications GET]", error);

    return NextResponse.json(
      errorResponse(
        "Unable to retrieve notifications.",
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ),
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
    );
  }
}