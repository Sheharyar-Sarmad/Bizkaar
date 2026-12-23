import "server-only";

import { NextRequest, NextResponse } from "next/server";

import {
  errorResponse,
  successResponse,
  HTTP_STATUS,
  HTTP_HEADERS,
} from "@/lib/api";

import { adminAuthService } from
  "@/modules/admin-auth/services/admin-auth.service";

import { ADMIN_AUTH_CONSTANTS } from
  "@/modules/admin-auth/constants/admin-auth.constants";


export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");

  if (!origin || origin !== request.nextUrl.origin) {
    return NextResponse.json(
      errorResponse(
        "Invalid request origin.",
        HTTP_STATUS.FORBIDDEN,
      ),
      { status: HTTP_STATUS.FORBIDDEN },
    );
  }

  try {
    const token = request.cookies.get(
      ADMIN_AUTH_CONSTANTS.SESSION_COOKIE_NAME,
    )?.value;

    if (token) {
      await adminAuthService.signOut(token);
    }

    const response = NextResponse.json(
      successResponse(
        null,
        "Admin signed out successfully.",
        HTTP_STATUS.OK,
      ),
      {
        status: HTTP_STATUS.OK,
        headers: {
          [HTTP_HEADERS.CACHE_CONTROL]: "no-store, private",
        },
      },
    );

    response.cookies.set({
      name: ADMIN_AUTH_CONSTANTS.SESSION_COOKIE_NAME,
      value: "",
      httpOnly: true,
      secure: process.env.APP_PHASE === "production",
      sameSite: "lax",
      path: "/",
      expires: new Date(0),
      maxAge: 0,
    });

    return response;
  } catch (error) {
    console.error("[Admin Sign-Out]", error);

    return NextResponse.json(
      errorResponse(
        "Unable to complete sign-out.",
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ),
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
    );
  }
}