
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
  platformAdminService,
  PlatformAdminError,
} from "@/modules/platform-admin-foundation";

const planUpdateSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  slug: z.string().trim().min(2).max(160).optional(),
  description: z.string().nullable().optional(),
  price: z.number().finite().min(0).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  billing_interval: z.enum(["MONTHLY", "YEARLY", "ONE_TIME"]).optional(),
  billing_interval_count: z.number().int().positive().optional(),
  is_active: z.boolean().optional(),
  is_public: z.boolean().optional(),
  display_order: z.number().int().min(0).optional(),
}).strict();

interface RouteContext {
  params: Promise<{
    planId: string;
  }>;
}

function handleError(error: unknown) {
  console.error("[Platform Admin Subscription Plan]", error);

  if (error instanceof PlatformAdminError) {
    const status =
      error.code === "NOT_FOUND"
        ? HTTP_STATUS.NOT_FOUND
        : error.code === "CONFLICT"
          ? HTTP_STATUS.CONFLICT
          : HTTP_STATUS.UNPROCESSABLE_CONTENT;

    return NextResponse.json(
      errorResponse(error.message, status),
      { status },
    );
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  ) {
    return NextResponse.json(
      errorResponse(
        "A subscription plan with this slug already exists.",
        HTTP_STATUS.CONFLICT,
      ),
      { status: HTTP_STATUS.CONFLICT },
    );
  }

  return NextResponse.json(
    errorResponse(
      "Unable to process the subscription plan request.",
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
    ),
    { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
  );
}

export async function GET(
  _request: NextRequest,
  context: RouteContext,
) {
  try {
    const { planId } = await context.params;

    const result = await platformAdminService.getPlan(planId);

    return NextResponse.json(
      successResponse(
        result,
        "Subscription plan retrieved successfully.",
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

export async function PATCH(
  request: NextRequest,
  context: RouteContext,
) {
  try {
    const { planId } = await context.params;

    const body: unknown = await request.json();
    const validation = planUpdateSchema.safeParse(body);

    if (
      !validation.success ||
      Object.keys(validation.data ?? {}).length === 0
    ) {
      return NextResponse.json(
        errorResponse(
          "Valid subscription plan update information is required.",
          HTTP_STATUS.UNPROCESSABLE_CONTENT,
          validation.success
            ? undefined
            : validation.error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message,
                code: issue.code,
              })),
        ),
        { status: HTTP_STATUS.UNPROCESSABLE_CONTENT },
      );
    }

    const result = await platformAdminService.updatePlan(
      planId,
      validation.data,
    );

    return NextResponse.json(
      successResponse(
        result,
        "Subscription plan updated successfully.",
        HTTP_STATUS.OK,
      ),
      { status: HTTP_STATUS.OK },
    );
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext,
) {
  try {
    const { planId } = await context.params;

    await platformAdminService.deletePlan(planId);

    return NextResponse.json(
      successResponse(
        null,
        "Subscription plan deleted successfully.",
        HTTP_STATUS.OK,
      ),
      { status: HTTP_STATUS.OK },
    );
  } catch (error) {
    return handleError(error);
  }
}
