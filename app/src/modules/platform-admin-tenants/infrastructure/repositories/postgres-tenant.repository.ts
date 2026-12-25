import "server-only";

import type { Pool, PoolClient } from "pg";

import { databaseConnection } from "@/infrastructure/connections";

import type { TenantRepositoryPort } from "../../application/ports/tenant.repository.port";

import type {
  TenantCreateInput,
  TenantListQuery,
  TenantListResult,
  TenantWithAccount,
} from "../../domain/types/tenant.types";

import type {
  TenantMembership,
  TenantMembershipCreateInput,
} from "../../domain/tenant-membership.types";

import {
  TenantConflictError,
  TenantBusinessCategoryNotFoundError,
} from "../../domain/errors/tenant.errors";

import {
  mapTenantRow,
  type TenantDatabaseRow,
} from "../mappers/tenant.mapper";

type Queryable = Pick<Pool, "query"> | Pick<PoolClient, "query">;

async function transaction<T>(
  pool: Pool,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("[Tenant Repository] Rollback failed:", rollbackError);
    }

    throw error;
  } finally {
    client.release();
  }
}

const TENANT_SELECT = `
  SELECT
    t.id,
    t.name,
    t.legal_name,
    t.slug,
    t.business_category_id,
    t.timezone,
    t.locale,
    t.created_at AS tenant_created_at,
    t.updated_at AS tenant_updated_at,
    a.id AS account_id,
    a.account_status,
    a.created_by_admin_id,
    a.activated_at,
    a.suspended_at,
    a.closed_at,
    a.status_reason,
    a.created_at AS account_created_at,
    a.updated_at AS account_updated_at
  FROM public.tenants t
  INNER JOIN public.tenant_accounts a ON a.tenant_id = t.id
`;

function mapMembership(row: TenantMembership): TenantMembership {
  return {
    ...row,
    invited_at: new Date(row.invited_at),
    accepted_at: row.accepted_at ? new Date(row.accepted_at) : null,
    suspended_at: row.suspended_at ? new Date(row.suspended_at) : null,
    removed_at: row.removed_at ? new Date(row.removed_at) : null,
    created_at: new Date(row.created_at),
    updated_at: new Date(row.updated_at),
  };
}

export class PostgresTenantRepository implements TenantRepositoryPort {
  private get pool(): Pool {
    return databaseConnection.getPool();
  }

  public async list(query: TenantListQuery): Promise<TenantListResult> {
    const values: unknown[] = [];
    const conditions: string[] = [];

    if (query.search) {
      values.push(`%${query.search}%`);
      const index = values.length;
      conditions.push(
        `(t.name ILIKE $${index} OR t.slug ILIKE $${index} OR t.legal_name ILIKE $${index})`,
      );
    }

    if (query.accountStatus) {
      values.push(query.accountStatus);
      conditions.push(`a.account_status = $${values.length}`);
    }

    if (query.businessCategoryId) {
      values.push(query.businessCategoryId);
      conditions.push(`t.business_category_id = $${values.length}`);
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const countResult = await this.pool.query<{ count: string }>(
      `
        SELECT COUNT(*)::text AS count
        FROM public.tenants t
        INNER JOIN public.tenant_accounts a ON a.tenant_id = t.id
        ${where}
      `,
      values,
    );

    const totalItems = Number(countResult.rows[0]?.count ?? 0);
    const totalPages = Math.ceil(totalItems / query.limit);

    const sortColumn = query.sortBy === "name" ? "t.name" : "t.created_at";
    const sortDirection = query.sortOrder === "asc" ? "ASC" : "DESC";

    const pageValues = [...values, query.limit, (query.page - 1) * query.limit];

    const result = await this.pool.query<TenantDatabaseRow>(
      `
        ${TENANT_SELECT}
        ${where}
        ORDER BY ${sortColumn} ${sortDirection}
        LIMIT $${pageValues.length - 1}
        OFFSET $${pageValues.length}
      `,
      pageValues,
    );

    return {
      items: result.rows.map(mapTenantRow),
      totalItems,
      page: query.page,
      limit: query.limit,
      totalPages,
    };
  }

  public async findById(tenantId: string): Promise<TenantWithAccount | null> {
    const result = await this.pool.query<TenantDatabaseRow>(
      `
        ${TENANT_SELECT}
        WHERE t.id = $1
        LIMIT 1
      `,
      [tenantId],
    );

    return result.rows[0] ? mapTenantRow(result.rows[0]) : null;
  }

  public async create(input: TenantCreateInput): Promise<TenantWithAccount> {
    try {
      return await transaction(this.pool, async (client) => {
        const category = await client.query(
          `
            SELECT id
            FROM public.tenant_business_categories
            WHERE id = $1 AND is_active = TRUE
            LIMIT 1
          `,
          [input.business_category_id],
        );

        if (!category.rows[0]) {
          throw new TenantBusinessCategoryNotFoundError();
        }

        const tenantResult = await client.query<{ id: string }>(
          `
            INSERT INTO public.tenants (
              name,
              legal_name,
              slug,
              business_category_id,
              timezone,
              locale
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id
          `,
          [
            input.name,
            input.legal_name ?? null,
            input.slug,
            input.business_category_id,
            input.timezone ?? "Asia/Karachi",
            input.locale ?? "en",
          ],
        );

        const tenantId = tenantResult.rows[0].id;

        await client.query(
          `
            INSERT INTO public.tenant_accounts (
              tenant_id,
              account_status,
              created_by_admin_id
            )
            VALUES ($1, 'PENDING', $2)
          `,
          [tenantId, input.created_by_admin_id ?? null],
        );

        const result = await client.query<TenantDatabaseRow>(
          `
            ${TENANT_SELECT}
            WHERE t.id = $1
            LIMIT 1
          `,
          [tenantId],
        );

        if (!result.rows[0]) {
          throw new Error("Created tenant could not be retrieved.");
        }

        return mapTenantRow(result.rows[0]);
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error
      ) {
        const code = String(error.code);

        if (code === "23505") {
          throw new TenantConflictError(
            "A tenant with this slug already exists.",
          );
        }
      }

      throw error;
    }
  }

  public async createOwnerMembership(
    input: TenantMembershipCreateInput,
  ): Promise<TenantMembership> {
    try {
      const result = await this.pool.query<TenantMembership>(
        `
          INSERT INTO public.tenant_memberships (
            tenant_id,
            email,
            first_name,
            last_name,
            role,
            status,
            invited_by_admin_id
          )
          VALUES ($1, LOWER($2), $3, $4, $5, 'INVITED', $6)
          RETURNING *
        `,
        [
          input.tenant_id,
          input.email,
          input.first_name,
          input.last_name,
          input.role,
          input.invited_by_admin_id,
        ],
      );

      return mapMembership(result.rows[0]);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        String(error.code) === "23505"
      ) {
        throw new TenantConflictError(
          "An owner membership already exists for this tenant or email.",
        );
      }

      throw error;
    }
  }

  public async updateInvitationId(
    membershipId: string,
    invitationId: string,
  ): Promise<void> {
    const result = await this.pool.query(
      `
        UPDATE public.tenant_memberships
        SET clerk_invitation_id = $2,
            updated_at = NOW()
        WHERE id = $1
          AND status = 'INVITED'
      `,
      [membershipId, invitationId],
    );

    if (result.rowCount !== 1) {
      throw new Error("Unable to persist the Clerk invitation.");
    }
  }
}
