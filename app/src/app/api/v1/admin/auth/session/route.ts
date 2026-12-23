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



export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(
      ADMIN_AUTH_CONSTANTS.SESSION_COOKIE_NAME,
    )?.value;

    if (!token) {
      return NextResponse.json(
        errorResponse(
          "No active admin session.",
          HTTP_STATUS.UNAUTHORIZED,
        ),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const result =
      await adminAuthService.authenticateSession(token);

    if (!result) {
      const response = NextResponse.json(
        errorResponse(
          "Admin session is invalid or expired.",
          HTTP_STATUS.UNAUTHORIZED,
        ),
        { status: HTTP_STATUS.UNAUTHORIZED },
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
    }

    return NextResponse.json(
      successResponse(
        {
          account: {
            id: result.account.id,
            accountName: result.account.accountName,
            firstName: result.account.firstName,
            lastName: result.account.lastName,
            email: result.account.email,
            phoneNumber: result.account.phoneNumber,
          },
          session: {
            id: result.session.id,
            createdAt: result.session.createdAt.toISOString(),
            expiresAt: result.session.expiresAt.toISOString(),
            lastUsedAt:
              result.session.lastUsedAt?.toISOString() ?? null,
          },
        },
        "Admin session validated successfully.",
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
    console.error("[Admin Session]", error);

    return NextResponse.json(
      errorResponse(
        "Unable to validate admin session.",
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