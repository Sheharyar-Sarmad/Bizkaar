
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

const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(160),
  description: z.string().nullable().optional(),
  thumbnail_url: z.string().url().nullable().optional(),
  is_active: z.boolean().optional(),
  display_order: z.number().int().min(0).optional(),
}).strict();

const categoryUpdateSchema = categoryCreateSchema.partial();

function getPageQuery(request: NextRequest): PageQuery {
  const params = request.nextUrl.searchParams;

  return {
    page: Number(params.get("page") ?? 1),
    limit: Number(params.get("limit") ?? 10),
    search: params.get("search") ?? undefined,
    sortBy:
      params.get("sortBy") === "name" ? "name" : "created_at",
    sortOrder:
      params.get("sortOrder") === "asc" ? "asc" : "desc",
  };
}

function handleError(error: unknown) {
  console.error("[Platform Admin Categories]", error);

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
        "A category with this slug already exists.",
        HTTP_STATUS.CONFLICT,
      ),
      { status: HTTP_STATUS.CONFLICT },
    );
  }

  return NextResponse.json(
    errorResponse(
      "Unable to process the business category request.",
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
    ),
    { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
  );
}

export async function GET(request: NextRequest) {
  try {
    const categoryId =
      request.nextUrl.searchParams.get("categoryId");

    const result = categoryId
      ? await platformAdminService.getCategory(categoryId)
      : await platformAdminService.listCategories(
          getPageQuery(request),
        );

    return NextResponse.json(
      successResponse(
        result,
        "Business categories retrieved successfully.",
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
    const validation = categoryCreateSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        errorResponse(
          "Invalid business category information.",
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

    const result = await platformAdminService.createCategory(
      validation.data,
    );

    return NextResponse.json(
      successResponse(
        result,
        "Business category created successfully.",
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

export async function PATCH(request: NextRequest) {
  try {
    const categoryId =
      request.nextUrl.searchParams.get("categoryId");

    if (!categoryId) {
      return NextResponse.json(
        errorResponse(
          "Category ID is required.",
          HTTP_STATUS.UNPROCESSABLE_CONTENT,
        ),
        { status: HTTP_STATUS.UNPROCESSABLE_CONTENT },
      );
    }

    const body: unknown = await request.json();
    const validation = categoryUpdateSchema.safeParse(body);

    if (
      !validation.success ||
      Object.keys(validation.data ?? {}).length === 0
    ) {
      return NextResponse.json(
        errorResponse(
          "Valid category update information is required.",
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

    const result = await platformAdminService.updateCategory(
      categoryId,
      validation.data,
    );

    return NextResponse.json(
      successResponse(
        result,
        "Business category updated successfully.",
        HTTP_STATUS.OK,
      ),
      { status: HTTP_STATUS.OK },
    );
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const categoryId =
      request.nextUrl.searchParams.get("categoryId");

    if (!categoryId) {
      return NextResponse.json(
        errorResponse(
          "Category ID is required.",
          HTTP_STATUS.UNPROCESSABLE_CONTENT,
        ),
        { status: HTTP_STATUS.UNPROCESSABLE_CONTENT },
      );
    }

    await platformAdminService.deleteCategory(categoryId);

    return NextResponse.json(
      successResponse(
        null,
        "Business category deleted successfully.",
        HTTP_STATUS.OK,
      ),
      { status: HTTP_STATUS.OK },
    );
  } catch (error) {
    return handleError(error);
  }
}
