
import "server-only";

import type { Pool, PoolClient } from "pg";

import { databaseConnection } from "@/infrastructure/connections";

import {
  PlatformAdminConflictError,
  PlatformAdminNotFoundError,
  PlatformAdminValidationError,
} from "../domain/platform-admin.errors";

import type {
  BusinessCategory,
  CategoryCreateInput,
  CategoryUpdateInput,
  PageQuery,
  PageResult,
  PlanCreateInput,
  PlanUpdateInput,
  SubscriptionPlan,
  Tenant,
  TenantAccount,
  TenantCreateInput,
  TenantSubscription,
  TenantSubscriptionCreateInput,
} from "../domain/platform-admin.types";

import type {
  PlatformAdminRepository,
} from "../domain/platform-admin.repository";

// ============================================================
// DATABASE COLUMN DEFINITIONS
// ============================================================

const CATEGORY_COLUMNS = `
  id,
  name,
  slug,
  description,
  thumbnail_url,
  is_active,
  display_order,
  created_by_admin_id,
  created_at,
  updated_at
`;

const PLAN_COLUMNS = `
  id,
  name,
  slug,
  description,
  price,
  currency,
  billing_interval,
  billing_interval_count,
  is_active,
  is_public,
  display_order,
  created_by_admin_id,
  created_at,
  updated_at
`;

const TENANT_COLUMNS = `
  id,
  name,
  legal_name,
  slug,
  business_category_id,
  timezone,
  locale,
  created_at,
  updated_at
`;

const ACCOUNT_COLUMNS = `
  id,
  tenant_id,
  account_status,
  created_by_admin_id,
  activated_at,
  suspended_at,
  closed_at,
  status_reason,
  created_at,
  updated_at
`;

const SUBSCRIPTION_COLUMNS = `
  id,
  tenant_id,
  plan_id,
  status,
  price_snapshot,
  currency_snapshot,
  billing_interval_snapshot,
  billing_interval_count_snapshot,
  current_period_start,
  current_period_end,
  trial_start,
  trial_end,
  activated_at,
  cancelled_at,
  ended_at,
  created_at,
  updated_at
`;

// ============================================================
// INTERNAL TYPES AND HELPERS
// ============================================================

type SortColumn = "created_at" | "name" | "price";

type SqlValue = string | number | boolean | null;

interface PaginationOptions {
  page: number;
  limit: number;
  offset: number;
  direction: "ASC" | "DESC";
}

function pagination(query: PageQuery): PaginationOptions {
  const page = Math.max(
    1,
    Math.floor(query.page || 1),
  );

  const limit = Math.min(
    100,
    Math.max(1, Math.floor(query.limit || 10)),
  );

  return {
    page,
    limit,
    offset: (page - 1) * limit,
    direction: query.sortOrder === "asc" ? "ASC" : "DESC",
  };
}

function sortColumn(value?: string): SortColumn {
  switch (value) {
    case "name":
      return "name";

    case "price":
      return "price";

    default:
      return "created_at";
  }
}

function categorySortColumn(value?: string): "name" | "created_at" {
  return value === "name" ? "name" : "created_at";
}

function buildSearchPattern(search?: string): string | null {
  const normalized = search?.trim();

  return normalized ? `%${normalized}%` : null;
}

function hasNoRows(rowCount: number | null): boolean {
  return rowCount === 0;
}

// ============================================================
// TRANSACTION HELPER
// ============================================================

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
      console.error(
        "[Platform Admin Repository] Transaction rollback failed:",
        rollbackError,
      );
    }

    throw error;
  } finally {
    client.release();
  }
}

// ============================================================
// POSTGRESQL PLATFORM ADMIN REPOSITORY
// ============================================================

export class PostgresPlatformAdminRepository
  implements PlatformAdminRepository
{
  private get pool(): Pool {
    return databaseConnection.getPool();
  }

  // ==========================================================
  // BUSINESS CATEGORIES
  // ==========================================================

  public async listCategories(
    query: PageQuery,
  ): Promise<PageResult<BusinessCategory>> {
    const p = pagination(query);
    const values: SqlValue[] = [];

    const searchPattern = buildSearchPattern(query.search);

    let where = "";

    if (searchPattern) {
      values.push(searchPattern);

      where = `
        WHERE (
          name ILIKE $1
          OR slug ILIKE $1
        )
      `;
    }

    const countResult = await this.pool.query<{ count: string }>(
      `
        SELECT COUNT(*)::text AS count
        FROM public.tenant_business_categories
        ${where}
      `,
      values,
    );

    const rows = await this.pool.query<BusinessCategory>(
      `
        SELECT ${CATEGORY_COLUMNS}
        FROM public.tenant_business_categories
        ${where}
        ORDER BY ${categorySortColumn(query.sortBy)} ${p.direction}
        LIMIT $${values.length + 1}
        OFFSET $${values.length + 2}
      `,
      [
        ...values,
        p.limit,
        p.offset,
      ],
    );

    return {
      items: rows.rows,
      totalItems: Number(countResult.rows[0]?.count ?? 0),
    };
  }

  public async getCategory(
    id: string,
  ): Promise<BusinessCategory | null> {
    const result = await this.pool.query<BusinessCategory>(
      `
        SELECT ${CATEGORY_COLUMNS}
        FROM public.tenant_business_categories
        WHERE id = $1
        LIMIT 1
      `,
      [id],
    );

    return result.rows[0] ?? null;
  }

  public async createCategory(
    input: CategoryCreateInput,
  ): Promise<BusinessCategory> {
    const result = await this.pool.query<BusinessCategory>(
      `
        INSERT INTO public.tenant_business_categories (
          name,
          slug,
          description,
          thumbnail_url,
          is_active,
          display_order,
          created_by_admin_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING ${CATEGORY_COLUMNS}
      `,
      [
        input.name,
        input.slug,
        input.description ?? null,
        input.thumbnail_url ?? null,
        input.is_active ?? true,
        input.display_order ?? 0,
        input.created_by_admin_id ?? null,
      ],
    );

    return result.rows[0];
  }

  public async updateCategory(
    id: string,
    input: CategoryUpdateInput,
  ): Promise<BusinessCategory> {
    return transaction(this.pool, async (client) => {
      // Lock category to prevent concurrent tenant assignment
      // while checking ownership and modifying the category.

      const locked = await client.query(
        `
          SELECT id
          FROM public.tenant_business_categories
          WHERE id = $1
          FOR UPDATE
        `,
        [id],
      );

      if (hasNoRows(locked.rowCount)) {
        throw new PlatformAdminNotFoundError(
          "Business category",
        );
      }

      const ownership = await client.query<{ owned: boolean }>(
        `
          SELECT EXISTS (
            SELECT 1
            FROM public.tenants
            WHERE business_category_id = $1
          ) AS owned
        `,
        [id],
      );

      if (ownership.rows[0]?.owned) {
        throw new PlatformAdminConflictError(
          "This business category cannot be modified because it is assigned to an existing tenant.",
        );
      }

      const allowedFields = [
        "name",
        "slug",
        "description",
        "thumbnail_url",
        "is_active",
        "display_order",
      ] as const;

      const fields: Partial<CategoryUpdateInput> = {};

      for (const key of allowedFields) {
        if (input[key] !== undefined) {
          Object.assign(fields, {
            [key]: input[key],
          });
        }
      }

      const entries = Object.entries(fields);

      if (entries.length === 0) {
        const current = await client.query<BusinessCategory>(
          `
            SELECT ${CATEGORY_COLUMNS}
            FROM public.tenant_business_categories
            WHERE id = $1
          `,
          [id],
        );

        return current.rows[0];
      }

      const assignments = entries.map(
        ([key], index) => `${key} = $${index + 2}`,
      );

      const result = await client.query<BusinessCategory>(
        `
          UPDATE public.tenant_business_categories
          SET ${assignments.join(", ")}
          WHERE id = $1
          RETURNING ${CATEGORY_COLUMNS}
        `,
        [
          id,
          ...entries.map(([, value]) => value as SqlValue),
        ],
      );

      return result.rows[0];
    });
  }

  public async deleteCategory(id: string): Promise<void> {
    await transaction(this.pool, async (client) => {
      const locked = await client.query(
        `
          SELECT id
          FROM public.tenant_business_categories
          WHERE id = $1
          FOR UPDATE
        `,
        [id],
      );

      if (hasNoRows(locked.rowCount)) {
        throw new PlatformAdminNotFoundError(
          "Business category",
        );
      }

      const ownership = await client.query<{ owned: boolean }>(
        `
          SELECT EXISTS (
            SELECT 1
            FROM public.tenants
            WHERE business_category_id = $1
          ) AS owned
        `,
        [id],
      );

      if (ownership.rows[0]?.owned) {
        throw new PlatformAdminConflictError(
          "This business category cannot be deleted because it is assigned to an existing tenant.",
        );
      }

      await client.query(
        `
          DELETE FROM public.tenant_business_categories
          WHERE id = $1
        `,
        [id],
      );
    });
  }

  // ==========================================================
  // SUBSCRIPTION PLANS
  // ==========================================================

  public async listPlans(
    query: PageQuery,
  ): Promise<PageResult<SubscriptionPlan>> {
    const p = pagination(query);

    const values: SqlValue[] = [];
    const conditions: string[] = [];

    const searchPattern = buildSearchPattern(query.search);

    if (searchPattern) {
      values.push(searchPattern);

      conditions.push(
        `(name ILIKE $${values.length} OR slug ILIKE $${values.length})`,
      );
    }

    if (
      query.status === "active" ||
      query.status === "inactive"
    ) {
      values.push(query.status === "active");

      conditions.push(
        `is_active = $${values.length}`,
      );
    }

    if (
      query.visibility === "public" ||
      query.visibility === "private"
    ) {
      values.push(query.visibility === "public");

      conditions.push(
        `is_public = $${values.length}`,
      );
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const countResult = await this.pool.query<{ count: string }>(
      `
        SELECT COUNT(*)::text AS count
        FROM public.subscription_plans
        ${where}
      `,
      values,
    );

    const rows = await this.pool.query<SubscriptionPlan>(
      `
        SELECT ${PLAN_COLUMNS}
        FROM public.subscription_plans
        ${where}
        ORDER BY ${sortColumn(query.sortBy)} ${p.direction}
        LIMIT $${values.length + 1}
        OFFSET $${values.length + 2}
      `,
      [
        ...values,
        p.limit,
        p.offset,
      ],
    );

    return {
      items: rows.rows,
      totalItems: Number(countResult.rows[0]?.count ?? 0),
    };
  }

  public async getPlan(
    id: string,
  ): Promise<SubscriptionPlan | null> {
    const result = await this.pool.query<SubscriptionPlan>(
      `
        SELECT ${PLAN_COLUMNS}
        FROM public.subscription_plans
        WHERE id = $1
        LIMIT 1
      `,
      [id],
    );

    return result.rows[0] ?? null;
  }

  public async createPlan(
    input: PlanCreateInput,
  ): Promise<SubscriptionPlan> {
    const result = await this.pool.query<SubscriptionPlan>(
      `
        INSERT INTO public.subscription_plans (
          name,
          slug,
          description,
          price,
          currency,
          billing_interval,
          billing_interval_count,
          is_active,
          is_public,
          display_order,
          created_by_admin_id
        )
        VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11
        )
        RETURNING ${PLAN_COLUMNS}
      `,
      [
        input.name,
        input.slug,
        input.description ?? null,
        input.price,
        input.currency ?? "PKR",
        input.billing_interval,
        input.billing_interval_count ?? 1,
        input.is_active ?? true,
        input.is_public ?? true,
        input.display_order ?? 0,
        input.created_by_admin_id ?? null,
      ],
    );

    return result.rows[0];
  }

  public async updatePlan(
    id: string,
    input: PlanUpdateInput,
  ): Promise<SubscriptionPlan> {
    return transaction(this.pool, async (client) => {
      // Lock the plan row. Subscription creation also locks
      // this row, preventing a concurrent ownership race.

      const locked = await client.query(
        `
          SELECT id
          FROM public.subscription_plans
          WHERE id = $1
          FOR UPDATE
        `,
        [id],
      );

      if (hasNoRows(locked.rowCount)) {
        throw new PlatformAdminNotFoundError(
          "Subscription plan",
        );
      }

      const ownership = await client.query<{ owned: boolean }>(
        `
          SELECT EXISTS (
            SELECT 1
            FROM public.tenant_subscriptions
            WHERE plan_id = $1
          ) AS owned
        `,
        [id],
      );

      if (ownership.rows[0]?.owned) {
        throw new PlatformAdminConflictError(
          "This subscription plan cannot be modified because it is referenced by an existing tenant subscription.",
        );
      }

      const allowedFields = [
        "name",
        "slug",
        "description",
        "price",
        "currency",
        "billing_interval",
        "billing_interval_count",
        "is_active",
        "is_public",
        "display_order",
      ] as const;

      const fields: Partial<PlanUpdateInput> = {};

      for (const key of allowedFields) {
        if (input[key] !== undefined) {
          Object.assign(fields, {
            [key]: input[key],
          });
        }
      }

      const entries = Object.entries(fields);

      if (entries.length === 0) {
        const current = await client.query<SubscriptionPlan>(
          `
            SELECT ${PLAN_COLUMNS}
            FROM public.subscription_plans
            WHERE id = $1
          `,
          [id],
        );

        return current.rows[0];
      }

      const assignments = entries.map(
        ([key], index) => `${key} = $${index + 2}`,
      );

      const result = await client.query<SubscriptionPlan>(
        `
          UPDATE public.subscription_plans
          SET ${assignments.join(", ")}
          WHERE id = $1
          RETURNING ${PLAN_COLUMNS}
        `,
        [
          id,
          ...entries.map(([, value]) => value as SqlValue),
        ],
      );

      return result.rows[0];
    });
  }

  public async deletePlan(id: string): Promise<void> {
    await transaction(this.pool, async (client) => {
      const locked = await client.query(
        `
          SELECT id
          FROM public.subscription_plans
          WHERE id = $1
          FOR UPDATE
        `,
        [id],
      );

      if (hasNoRows(locked.rowCount)) {
        throw new PlatformAdminNotFoundError(
          "Subscription plan",
        );
      }

      const ownership = await client.query<{ owned: boolean }>(
        `
          SELECT EXISTS (
            SELECT 1
            FROM public.tenant_subscriptions
            WHERE plan_id = $1
          ) AS owned
        `,
        [id],
      );

      if (ownership.rows[0]?.owned) {
        throw new PlatformAdminConflictError(
          "This subscription plan cannot be deleted because it is referenced by an existing tenant subscription.",
        );
      }

      await client.query(
        `
          DELETE FROM public.subscription_plans
          WHERE id = $1
        `,
        [id],
      );
    });
  }

  // ==========================================================
  // TENANTS AND TENANT ACCOUNTS
  // ==========================================================

  public async listTenants(
    query: PageQuery,
  ): Promise<PageResult<Tenant>> {
    const p = pagination(query);

    const values: SqlValue[] = [];
    const searchPattern = buildSearchPattern(query.search);

    let where = "";

    if (searchPattern) {
      values.push(searchPattern);

      where = `
        WHERE (
          name ILIKE $1
          OR slug ILIKE $1
          OR legal_name ILIKE $1
        )
      `;
    }

    const countResult = await this.pool.query<{ count: string }>(
      `
        SELECT COUNT(*)::text AS count
        FROM public.tenants
        ${where}
      `,
      values,
    );

    const rows = await this.pool.query<Tenant>(
      `
        SELECT ${TENANT_COLUMNS}
        FROM public.tenants
        ${where}
        ORDER BY created_at ${p.direction}, id ASC
        LIMIT $${values.length + 1}
        OFFSET $${values.length + 2}
      `,
      [
        ...values,
        p.limit,
        p.offset,
      ],
    );

    return {
      items: rows.rows,
      totalItems: Number(countResult.rows[0]?.count ?? 0),
    };
  }

  public async getTenant(
    id: string,
  ): Promise<Tenant | null> {
    const result = await this.pool.query<Tenant>(
      `
        SELECT ${TENANT_COLUMNS}
        FROM public.tenants
        WHERE id = $1
        LIMIT 1
      `,
      [id],
    );

    return result.rows[0] ?? null;
  }

  public async createTenant(
    input: TenantCreateInput,
  ): Promise<{
    tenant: Tenant;
    account: TenantAccount;
  }> {
    return transaction(this.pool, async (client) => {
      // Share lock prevents category deletion or modification
      // while this tenant is being created.

      const category = await client.query(
        `
          SELECT id
          FROM public.tenant_business_categories
          WHERE id = $1
            AND is_active = TRUE
          FOR SHARE
        `,
        [input.business_category_id],
      );

      if (hasNoRows(category.rowCount)) {
        throw new PlatformAdminValidationError(
          "The selected business category does not exist or is inactive.",
        );
      }

      const tenantResult = await client.query<Tenant>(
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
          RETURNING ${TENANT_COLUMNS}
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

      const tenant = tenantResult.rows[0];

      const accountResult = await client.query<TenantAccount>(
        `
          INSERT INTO public.tenant_accounts (
            tenant_id,
            account_status,
            created_by_admin_id
          )
          VALUES ($1, 'PENDING', $2)
          RETURNING ${ACCOUNT_COLUMNS}
        `,
        [
          tenant.id,
          input.created_by_admin_id ?? null,
        ],
      );

      return {
        tenant,
        account: accountResult.rows[0],
      };
    });
  }

  // ==========================================================
  // TENANT SUBSCRIPTIONS
  // ==========================================================

  public async listTenantSubscriptions(
    tenantId: string,
    query: PageQuery,
  ): Promise<PageResult<TenantSubscription>> {
    const p = pagination(query);

    const countResult = await this.pool.query<{ count: string }>(
      `
        SELECT COUNT(*)::text AS count
        FROM public.tenant_subscriptions
        WHERE tenant_id = $1
      `,
      [tenantId],
    );

    const rows = await this.pool.query<TenantSubscription>(
      `
        SELECT ${SUBSCRIPTION_COLUMNS}
        FROM public.tenant_subscriptions
        WHERE tenant_id = $1
        ORDER BY created_at ${p.direction}, id ASC
        LIMIT $2
        OFFSET $3
      `,
      [
        tenantId,
        p.limit,
        p.offset,
      ],
    );

    return {
      items: rows.rows,
      totalItems: Number(countResult.rows[0]?.count ?? 0),
    };
  }

  public async createTenantSubscription(
    input: TenantSubscriptionCreateInput,
  ): Promise<TenantSubscription> {
    return transaction(this.pool, async (client) => {
      // Lock tenant to serialize subscription creation
      // for the same tenant.

      const tenant = await client.query(
        `
          SELECT id
          FROM public.tenants
          WHERE id = $1
          FOR UPDATE
        `,
        [input.tenant_id],
      );

      if (hasNoRows(tenant.rowCount)) {
        throw new PlatformAdminNotFoundError("Tenant");
      }

      // Lock plan to prevent concurrent plan modification
      // or deletion while creating its subscription.

      const plan = await client.query<SubscriptionPlan>(
        `
          SELECT ${PLAN_COLUMNS}
          FROM public.subscription_plans
          WHERE id = $1
            AND is_active = TRUE
          FOR UPDATE
        `,
        [input.plan_id],
      );

      if (hasNoRows(plan.rowCount)) {
        throw new PlatformAdminValidationError(
          "The selected subscription plan does not exist or is inactive.",
        );
      }

      const selectedPlan = plan.rows[0];

      const result = await client.query<TenantSubscription>(
        `
          INSERT INTO public.tenant_subscriptions (
            tenant_id,
            plan_id,
            status,
            price_snapshot,
            currency_snapshot,
            billing_interval_snapshot,
            billing_interval_count_snapshot
          )
          VALUES ($1, $2, 'PENDING', $3, $4, $5, $6)
          RETURNING ${SUBSCRIPTION_COLUMNS}
        `,
        [
          input.tenant_id,
          input.plan_id,
          selectedPlan.price,
          selectedPlan.currency,
          selectedPlan.billing_interval,
          selectedPlan.billing_interval_count,
        ],
      );

      return result.rows[0];
    });
  }
}

// ============================================================
// REPOSITORY INSTANCE
// ============================================================

export const postgresPlatformAdminRepository =
  new PostgresPlatformAdminRepository();
