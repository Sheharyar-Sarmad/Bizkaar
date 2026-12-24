import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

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

const analyticsQuerySchema = z.object({
  period: z.enum(["7d", "30d", "90d", "12m"]).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
}).strict().refine(
  (data) => !(data.from && data.to && data.from > data.to),
  { message: "Start date must be before or equal to end date.", path: ["from"] },
).refine(
  (data) => !((data.from && !data.to) || (!data.from && data.to)),
  { message: "Both from and to dates are required.", path: ["to"] },
).refine(
  (data) => !(data.period && data.from),
  { message: "Use either a period or a custom date range.", path: ["period"] },
);

function handleError(error: unknown) {
  console.error("[Platform Admin Dashboard Analytics]", error);

  return NextResponse.json(
    errorResponse(
      "Unable to retrieve dashboard analytics.",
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
        errorResponse("Authentication required.", HTTP_STATUS.UNAUTHORIZED),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const params = request.nextUrl.searchParams;

    const validation = analyticsQuerySchema.safeParse({
      period: params.get("period") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
    });

    if (!validation.success) {
      return NextResponse.json(
        errorResponse(
          "Invalid dashboard analytics filters.",
          HTTP_STATUS.UNPROCESSABLE_CONTENT,
          validation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
            code: issue.code,
          })),
        ),
        { status: HTTP_STATUS.UNPROCESSABLE_CONTENT },
      );
    }

    const result = await platformAdminDashboardService.getAnalytics(validation.data);

    return NextResponse.json(
      successResponse(
        result,
        "Dashboard analytics retrieved successfully.",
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