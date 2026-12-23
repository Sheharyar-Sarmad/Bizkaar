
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

import type { PageQuery } from "@/modules/platform-admin-foundation";

const planCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(160),
  description: z.string().nullable().optional(),
  price: z.number().finite().min(0),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  billing_interval: z.enum(["MONTHLY", "YEARLY", "ONE_TIME"]),
  billing_interval_count: z.number().int().positive().optional(),
  is_active: z.boolean().optional(),
  is_public: z.boolean().optional(),
  display_order: z.number().int().min(0).optional(),
}).strict();

function getPageQuery(request: NextRequest): PageQuery {
  const params = request.nextUrl.searchParams;

  const status = params.get("status");
  const visibility = params.get("visibility");
  const sortBy = params.get("sortBy");

  return {
    page: Number(params.get("page") ?? 1),
    limit: Number(params.get("limit") ?? 10),
    search: params.get("search") ?? undefined,
    sortBy:
      sortBy === "name" || sortBy === "price"
        ? sortBy
        : "created_at",
    sortOrder:
      params.get("sortOrder") === "asc" ? "asc" : "desc",
    status:
      status === "active" || status === "inactive"
        ? status
        : undefined,
    visibility:
      visibility === "public" || visibility === "private"
        ? visibility
        : undefined,
  };
}

function handleError(error: unknown) {
  console.error("[Platform Admin Subscription Plans]", error);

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

export async function GET(request: NextRequest) {
  try {
    const result = await platformAdminService.listPlans(
      getPageQuery(request),
    );

    return NextResponse.json(
      successResponse(
        result,
        "Subscription plans retrieved successfully.",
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

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const validation = planCreateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        errorResponse(
          "Invalid subscription plan information.",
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

    const result = await platformAdminService.createPlan(
      validation.data,
    );

    return NextResponse.json(
      successResponse(
        result,
        "Subscription plan created successfully.",
        HTTP_STATUS.CREATED,
      ),
      {
        status: HTTP_STATUS.CREATED,
        headers: {
          [HTTP_HEADERS.CACHE_CONTROL]: "no-store, private",
        },
      },
    );
  } catch (error) {
    return handleError(error);
  }
}
