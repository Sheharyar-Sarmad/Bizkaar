import type {
  Tenant,
  TenantAccount,
  TenantWithAccount,
} from "../../domain/types/tenant.types";

export interface TenantDatabaseRow {
  id: string;
  name: string;
  legal_name: string | null;
  slug: string;
  business_category_id: string;
  timezone: string;
  locale: string;
  tenant_created_at: Date;
  tenant_updated_at: Date;
  account_id: string;
  account_status: TenantAccount["account_status"];
  created_by_admin_id: string | null;
  activated_at: Date | null;
  suspended_at: Date | null;
  closed_at: Date | null;
  status_reason: string | null;
  account_created_at: Date;
  account_updated_at: Date;
}

export function mapTenantRow(row: TenantDatabaseRow): TenantWithAccount {
  const tenant: Tenant = {
    id: row.id,
    name: row.name,
    legal_name: row.legal_name,
    slug: row.slug,
    business_category_id: row.business_category_id,
    timezone: row.timezone,
    locale: row.locale,
    created_at: row.tenant_created_at,
    updated_at: row.tenant_updated_at,
  };

  const account: TenantAccount = {
    id: row.account_id,
    tenant_id: row.id,
    account_status: row.account_status,
    created_by_admin_id: row.created_by_admin_id,
    activated_at: row.activated_at,
    suspended_at: row.suspended_at,
    closed_at: row.closed_at,
    status_reason: row.status_reason,
    created_at: row.account_created_at,
    updated_at: row.account_updated_at,
  };

  return { tenant, account };
}
