import "server-only";

import { databaseConnection } from
  "@/infrastructure/connections/database.connection";

import type {
  AdminAccount,
  AdminSession,
  AuthenticatedAdmin,
  CreateAdminSessionInput,
  VerifiedAdminIdentity,
} from "@/modules/admin-auth/types/admin-auth.types";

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

interface AdminSessionRow {
  id: string;
  admin_id: string;
  expires_at: Date;
  last_used_at: Date | null;
  created_at: Date;
}

function mapAccount(row: AdminAccountRow): AdminAccount {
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

function mapSession(row: AdminSessionRow): AdminSession {
  return {
    id: row.id,
    adminId: row.admin_id,
    expiresAt: row.expires_at,
    lastUsedAt: row.last_used_at,
    createdAt: row.created_at,
  };
}

export class AdminAuthRepository {
  private readonly pool = databaseConnection.getPool();

  /**
   * Finds a pre-provisioned account using the verified Google email.
   *
   * If the account has no Clerk identity bound yet, bind the verified
   * Clerk user ID inside the same transaction.
   *
   * Never creates an admin account here.
   */
  public async findOrBindVerifiedAdmin(
    identity: VerifiedAdminIdentity,
  ): Promise<AdminAccount | null> {
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");

      const result = await client.query<AdminAccountRow>(
        `
          SELECT
            id,
            account_name,
            first_name,
            last_name,
            email,
            phone_number,
            clerk_user_id,
            created_at,
            updated_at
          FROM public.admin_accounts
          WHERE LOWER(email) = LOWER($1)
          FOR UPDATE
        `,
        [identity.email],
      );

      const row = result.rows[0];

      if (!row) {
        await client.query("ROLLBACK");
        return null;
      }

      if (
        row.clerk_user_id &&
        row.clerk_user_id !== identity.clerkUserId
      ) {
        await client.query("ROLLBACK");
        return null;
      }

      if (!row.clerk_user_id) {
        const binding = await client.query<AdminAccountRow>(
          `
            UPDATE public.admin_accounts
            SET
              clerk_user_id = $2,
              updated_at = NOW()
            WHERE id = $1
              AND clerk_user_id IS NULL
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
          [row.id, identity.clerkUserId],
        );

        if (!binding.rows[0]) {
          await client.query("ROLLBACK");
          return null;
        }

        await client.query("COMMIT");

        return mapAccount(binding.rows[0]);
      }

      await client.query("COMMIT");

      return mapAccount(row);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Creates a new opaque application session.
   *
   * Only the SHA-256 token hash is stored in PostgreSQL.
   */
  public async createSession(
    input: CreateAdminSessionInput,
  ): Promise<AdminSession> {
    const result = await this.pool.query<AdminSessionRow>(
      `
        INSERT INTO public.admin_sessions (
          admin_id,
          token_hash,
          ip_address,
          user_agent,
          expires_at
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
          id,
          admin_id,
          expires_at,
          last_used_at,
          created_at
      `,
      [
        input.adminId,
        input.tokenHash,
        input.ipAddress ?? null,
        input.userAgent ?? null,
        input.expiresAt,
      ],
    );

    return mapSession(result.rows[0]);
  }

  /**
   * Validates the application session and updates last_used_at.
   *
   * The raw token is never sent to SQL.
   * PostgreSQL is the authoritative session store.
   */
  public async findValidSession(
    tokenHash: string,
  ): Promise<AuthenticatedAdmin | null> {
    const result = await this.pool.query<
      AdminSessionRow & {
        account_id: string;
        account_name: string;
        first_name: string;
        last_name: string;
        email: string;
        phone_number: string;
        clerk_user_id: string;
        account_created_at: Date;
        account_updated_at: Date;
      }
    >(
      `
        UPDATE public.admin_sessions AS session
        SET last_used_at = NOW()
        FROM public.admin_accounts AS account
        WHERE session.admin_id = account.id
          AND session.token_hash = $1
          AND session.revoked_at IS NULL
          AND session.expires_at > NOW()
        RETURNING
          session.id,
          session.admin_id,
          session.expires_at,
          session.last_used_at,
          session.created_at,
          account.id AS account_id,
          account.account_name,
          account.first_name,
          account.last_name,
          account.email,
          account.phone_number,
          account.clerk_user_id,
          account.created_at AS account_created_at,
          account.updated_at AS account_updated_at
      `,
      [tokenHash],
    );

    const row = result.rows[0];

    if (!row) return null;

    return {
      session: mapSession({
        id: row.id,
        admin_id: row.admin_id,
        expires_at: row.expires_at,
        last_used_at: row.last_used_at,
        created_at: row.created_at,
      }),

      account: mapAccount({
        id: row.account_id,
        account_name: row.account_name,
        first_name: row.first_name,
        last_name: row.last_name,
        email: row.email,
        phone_number: row.phone_number,
        clerk_user_id: row.clerk_user_id,
        created_at: row.account_created_at,
        updated_at: row.account_updated_at,
      }),
    };
  }

  /**
   * Revokes one application session.
   */
  public async revokeSession(
    tokenHash: string,
  ): Promise<boolean> {
    const result = await this.pool.query(
      `
        UPDATE public.admin_sessions
        SET revoked_at = NOW()
        WHERE token_hash = $1
          AND revoked_at IS NULL
      `,
      [tokenHash],
    );

    return (result.rowCount ?? 0) > 0;
  }

  /**
   * Revokes every active session belonging to an admin.
   */
  public async revokeAllSessions(
    adminId: string,
  ): Promise<number> {
    const result = await this.pool.query(
      `
        UPDATE public.admin_sessions
        SET revoked_at = NOW()
        WHERE admin_id = $1
          AND revoked_at IS NULL
      `,
      [adminId],
    );

    return result.rowCount ?? 0;
  }
}

export const adminAuthRepository = new AdminAuthRepository();