import "server-only";

import { NextRequest, NextResponse } from "next/server";

import {
  errorResponse,
  successResponse,
  HTTP_STATUS,
  HTTP_HEADERS,
} from "@/lib/api";

import { tenantService } from "@/modules/platform-admin-tenants";
import { authenticatePlatformAdmin } from "@/modules/platform-admin-tenants/infrastructure/auth/platform-admin-session";

interface RouteContext {
  params: Promise<{
    tenantId: string;
  }>;
}

export async function GET(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const admin = await authenticatePlatformAdmin(request);

    if (!admin) {
      return NextResponse.json(
        errorResponse(
          "Administrator authentication is required.",
          HTTP_STATUS.UNAUTHORIZED,
        ),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const { tenantId } = await context.params;

    const uuidSchema =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidSchema.test(tenantId)) {
      return NextResponse.json(
        errorResponse(
          "Invalid tenant ID.",
          HTTP_STATUS.UNPROCESSABLE_CONTENT,
        ),
        { status: HTTP_STATUS.UNPROCESSABLE_CONTENT },
      );
    }

    const tenant = await tenantService.get(tenantId);

    return NextResponse.json(
      successResponse(
        tenant,
        "Tenant retrieved successfully.",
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
    console.error("[Platform Admin Tenant Detail API]", error);

    return NextResponse.json(
      errorResponse(
        "Unable to retrieve tenant details.",
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ),
      {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          [HTTP_HEADERS.CACHE_CONTROL]: "no-store",
        },
      },
    );
  }
}
