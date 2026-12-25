import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import {
  errorResponse,
  successResponse,
  HTTP_STATUS,
  HTTP_HEADERS,
} from "@/lib/api";

import { tenantService } from "@/modules/platform-admin-tenants";

import {
  createTenantSchema,
} from "@/modules/platform-admin-tenants/schemas/create-tenant.schema";

import {
  authenticatePlatformAdmin,
} from "@/modules/platform-admin-tenants/infrastructure/auth/platform-admin-session";

const tenantListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(150).optional(),
  sortBy: z.enum(["name", "created_at"]).default("created_at"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  accountStatus: z.enum([
    "PENDING",
    "ACTIVE",
    "SUSPENDED",
    "CLOSED",
  ]).optional(),
  businessCategoryId: z.string().uuid().optional(),
}).strict();

function privateHeaders() {
  return {
    [HTTP_HEADERS.CACHE_CONTROL]: "no-store, private",
  };
}

function unauthorizedResponse() {
  return NextResponse.json(
    errorResponse(
      "Administrator authentication is required.",
      HTTP_STATUS.UNAUTHORIZED,
    ),
    {
      status: HTTP_STATUS.UNAUTHORIZED,
      headers: privateHeaders(),
    },
  );
}

function handleError(error: unknown) {
  console.error("[Platform Admin Tenants API]", error);

  const code =
    typeof error === "object" &&
    error !== null &&
    "code" in error
      ? String(error.code)
      : "";

  const message =
    error instanceof Error
      ? error.message
      : "Unable to process the tenant request.";

  if (
    code === "TENANT_NOT_FOUND" ||
    code === "NOT_FOUND"
  ) {
    return NextResponse.json(
      errorResponse("Tenant not found.", HTTP_STATUS.NOT_FOUND),
      {
        status: HTTP_STATUS.NOT_FOUND,
        headers: privateHeaders(),
      },
    );
  }

  if (
    code === "TENANT_CONFLICT" ||
    code === "CONFLICT" ||
    code === "23505"
  ) {
    return NextResponse.json(
      errorResponse(
        "A tenant with these details already exists.",
        HTTP_STATUS.CONFLICT,
      ),
      {
        status: HTTP_STATUS.CONFLICT,
        headers: privateHeaders(),
      },
    );
  }

  if (
    code === "TENANT_VALIDATION_ERROR" ||
    code === "VALIDATION_ERROR"
  ) {
    return NextResponse.json(
      errorResponse(message, HTTP_STATUS.UNPROCESSABLE_CONTENT),
      {
        status: HTTP_STATUS.UNPROCESSABLE_CONTENT,
        headers: privateHeaders(),
      },
    );
  }

  return NextResponse.json(
    errorResponse(
      "Unable to process the tenant request.",
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
    ),
    {
      status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
      headers: privateHeaders(),
    },
  );
}

export async function GET(request: NextRequest) {
  try {
    const admin = await authenticatePlatformAdmin(request);

    if (!admin) {
      return unauthorizedResponse();
    }

    const validation = tenantListQuerySchema.safeParse(
      Object.fromEntries(request.nextUrl.searchParams.entries()),
    );

    if (!validation.success) {
      return NextResponse.json(
        errorResponse(
          "Invalid tenant query.",
          HTTP_STATUS.UNPROCESSABLE_CONTENT,
          validation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
            code: issue.code,
          })),
        ),
        {
          status: HTTP_STATUS.UNPROCESSABLE_CONTENT,
          headers: privateHeaders(),
        },
      );
    }

    const result = await tenantService.list(validation.data);

    return NextResponse.json(
      successResponse(
        result,
        "Tenants retrieved successfully.",
        HTTP_STATUS.OK,
      ),
      {
        status: HTTP_STATUS.OK,
        headers: privateHeaders(),
      },
    );
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await authenticatePlatformAdmin(request);

    if (!admin) {
      return unauthorizedResponse();
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        errorResponse(
          "Request body must contain valid JSON.",
          HTTP_STATUS.BAD_REQUEST,
        ),
        {
          status: HTTP_STATUS.BAD_REQUEST,
          headers: privateHeaders(),
        },
      );
    }

    const validation = createTenantSchema.safeParse(body);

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
        {
          status: HTTP_STATUS.UNPROCESSABLE_CONTENT,
          headers: privateHeaders(),
        },
      );
    }

    const result = await tenantService.create({
      ...validation.data,
      created_by_admin_id: admin.accountId,
    });

    return NextResponse.json(
      successResponse(
        result,
        "Tenant created successfully.",
        HTTP_STATUS.CREATED,
      ),
      {
        status: HTTP_STATUS.CREATED,
        headers: privateHeaders(),
      },
    );
  } catch (error) {
    return handleError(error);
  }
}
