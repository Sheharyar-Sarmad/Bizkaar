
import "server-only";

import { auth, currentUser } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { PoolClient } from "pg";

import {
  errorResponse,
  successResponse,
  HTTP_STATUS,
  HTTP_HEADERS,
} from "@/lib/api";

import { databaseConnection } from
  "@/infrastructure/connections/database.connection";

import { randomUUID } from "node:crypto";

import { OutboxRepository } from
  "@/infrastructure/messaging/outbox/outbox.repository";

import { ADMIN_NOTIFICATION_TYPES } from
  "@/modules/admin-auth/constants/admin-auth.constants";

import { adminNotificationService } from
  "@/modules/admin-auth/notifications/admin-notification.service";

import {
  EMAIL_EVENT_VERSION,
  EMAIL_EVENTS,
  EMAIL_TOPICS,
} from "@/modules/email/domain/email.constants";

const outboxRepository = new OutboxRepository();

const registrationSchema = z.object({
  accountName: z.string().trim().min(2).max(100),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  phoneNumber: z.string().trim().min(5).max(30),
});

interface AdminAccountRow {
  id: string;
  account_name: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  clerk_user_id: string;
  created_at: Date;
  updated_at: Date;
}

function mapAdminAccount(row: AdminAccountRow) {
  return {
    id: row.id,
    accountName: row.account_name,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phoneNumber: row.phone_number,
    clerkUserId: row.clerk_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function rollbackSafely(client: PoolClient): Promise<void> {
  try {
    await client.query("ROLLBACK");
  } catch (error) {
    console.error("[Admin Sign-Up] Rollback failed:", error);
  }
}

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
    // Verify the authenticated Clerk identity.
    const clerkSession = await auth();

    if (!clerkSession.isAuthenticated || !clerkSession.userId) {
      return NextResponse.json(
        errorResponse(
          "Google authentication is required.",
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

    // Validate registration information.
    const body: unknown = await request.json();
    const validation = registrationSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        errorResponse(
          "Invalid registration details.",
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

    const input = validation.data;

    // Acquire a database client for an atomic registration.
    const client = await databaseConnection.getPool().connect();

    try {
      await client.query("BEGIN");

      // Must match the advisory lock used by the existing DB trigger.
      await client.query(
        "SELECT pg_advisory_xact_lock($1, $2)",
        [741852, 1],
      );

      // Check the existing account count.
      const countResult = await client.query<{ count: string }>(
        `
          SELECT COUNT(*)::text AS count
          FROM public.admin_accounts
        `,
      );

      const accountCount = Number(
        countResult.rows[0]?.count ?? 0,
      );

      if (accountCount >= 2) {
        await client.query("ROLLBACK");

        return NextResponse.json(
          errorResponse(
            "The maximum number of admin accounts has been reached.",
            HTTP_STATUS.CONFLICT,
            [
              {
                code: "ADMIN_ACCOUNT_LIMIT_REACHED",
                message: "Only two admin accounts are permitted.",
              },
            ],
          ),
          { status: HTTP_STATUS.CONFLICT },
        );
      }

      // Create the account.
      const result = await client.query<AdminAccountRow>(
        `
          INSERT INTO public.admin_accounts (
            account_name,
            first_name,
            last_name,
            email,
            phone_number,
            clerk_user_id
          )
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING
            id,
            account_name,
            first_name,
            last_name,
            email,
            phone_number,
            clerk_user_id,
            created_at,
            updated_at
        `,
        [
          input.accountName,
          input.firstName,
          input.lastName,
          email.emailAddress.trim().toLowerCase(),
          input.phoneNumber,
          user.id,
        ],
      );

      const account = result.rows[0];

      if (!account) {
        throw new Error("Admin account creation returned no record.");
      }

      // Both writes use the account transaction: all commit or none do.
      await adminNotificationService.create(
        {
          adminId: account.id,
          type: ADMIN_NOTIFICATION_TYPES.ACCOUNT,
          title: "Administrator account created",
          message: `Your administrator account "${account.account_name}" is ready.`,
          data: { accountId: account.id },
        },
        client,
      );

      await outboxRepository.enqueue(client, {
        aggregateType: "ADMIN_ACCOUNT",
        aggregateId: account.id,
        eventType: EMAIL_EVENTS.ADMIN_ACCOUNT_CREATED,
        eventVersion: EMAIL_EVENT_VERSION,
        topic: EMAIL_TOPICS.DOMAIN_EVENTS,
        payload: {
          email: account.email,
          firstName: account.first_name,
          accountName: account.account_name,
        },
        correlationId: randomUUID(),
      });

      await client.query("COMMIT");

      return NextResponse.json(
        successResponse(
          {
            account: mapAdminAccount(account),
          },
          "Admin account registered successfully.",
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
      await rollbackSafely(client);

      // PostgreSQL unique constraint violation.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        return NextResponse.json(
          errorResponse(
            "An account with these registration details already exists.",
            HTTP_STATUS.CONFLICT,
            [
              {
                code: "ADMIN_ACCOUNT_ALREADY_EXISTS",
                message: "Email, account name or identity is already registered.",
              },
            ],
          ),
          { status: HTTP_STATUS.CONFLICT },
        );
      }

      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("[Admin Sign-Up]", error);

    return NextResponse.json(
      errorResponse(
        "Unable to complete admin registration.",
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
      ),
      {
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        headers: {
          [HTTP_HEADERS.CACHE_CONTROL]: "no-store, private",
        },
      },
    );
  }
}