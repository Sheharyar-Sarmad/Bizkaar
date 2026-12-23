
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

const tenantCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  legal_name: z.string().trim().max(200).nullable().optional(),
  slug: z.string().trim().min(2).max(160),
  business_category_id: z.string().uuid(),
  timezone: z.string().trim().min(1).max(100).optional(),
  locale: z.string().trim().min(1).max(20).optional(),
}).strict();

function getPageQuery(request: NextRequest): PageQuery {
  const params = request.nextUrl.searchParams;

  return {
    page: Number(params.get("page") ?? 1),
    limit: Number(params.get("limit") ?? 10),
    search: params.get("search") ?? undefined,
    sortOrder:
      params.get("sortOrder") === "asc" ? "asc" : "desc",
  };
}

function handleError(error: unknown) {
  console.error("[Platform Admin Tenants]", error);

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
        "A tenant with these details already exists.",
        HTTP_STATUS.CONFLICT,
      ),
      { status: HTTP_STATUS.CONFLICT },
    );
  }

  return NextResponse.json(
    errorResponse(
      "Unable to process the tenant request.",
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
    ),
    { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
  );
}

export async function GET(request: NextRequest) {
  try {
    const query = getPageQuery(request);

    const result = await platformAdminService.listTenants(query);

    return NextResponse.json(
      successResponse(
        result,
        "Tenants retrieved successfully.",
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
    const validation = tenantCreateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        errorResponse(
          "Invalid tenant information.",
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

    const result = await platformAdminService.createTenant(
      validation.data,
    );

    return NextResponse.json(
      successResponse(
        result,
        "Tenant created successfully.",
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
