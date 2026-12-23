import "server-only";

import { auth, currentUser } from "@clerk/nextjs/server";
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
    const clerkSession = await auth();

    if (!clerkSession.isAuthenticated || !clerkSession.userId) {
      return NextResponse.json(
        errorResponse(
          "Authentication required.",
          HTTP_STATUS.UNAUTHORIZED,
        ),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const user = await currentUser();

    if (!user || user.id !== clerkSession.userId) {
      return NextResponse.json(
        errorResponse(
          "Identity verification failed.",
          HTTP_STATUS.UNAUTHORIZED,
        ),
        { status: HTTP_STATUS.UNAUTHORIZED },
      );
    }

    const email = user.primaryEmailAddress;

    if (!email || email.verification?.status !== "verified") {
      return NextResponse.json(
        errorResponse(
          "A verified email address is required.",
          HTTP_STATUS.FORBIDDEN,
        ),
        { status: HTTP_STATUS.FORBIDDEN },
      );
    }

    const result =
      await adminAuthService.signInWithVerifiedIdentity({
        clerkUserId: user.id,
        email: email.emailAddress,
        emailVerified: true,
      });

    if (!result) {
      return NextResponse.json(
        errorResponse(
          "This account is not authorized for Bizkaar administration.",
          HTTP_STATUS.FORBIDDEN,
        ),
        { status: HTTP_STATUS.FORBIDDEN },
      );
    }

    const response = NextResponse.json(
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
            expiresAt: result.expiresAt.toISOString(),
          },
        },
        "Admin authentication successful.",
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
      value: result.token,
      httpOnly: true,
      secure: process.env.APP_PHASE === "production",
      sameSite: "lax",
      path: "/",
      expires: result.expiresAt,
      maxAge: ADMIN_AUTH_CONSTANTS.SESSION_TTL_SECONDS,
    });

    return response;
  } catch (error) {
    console.error("[Admin Sign-In]", error);

    return NextResponse.json(
      errorResponse(
        "Unable to complete admin authentication.",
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