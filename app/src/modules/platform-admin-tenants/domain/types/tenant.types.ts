import type { TenantAccountStatus } from "../enums/tenant-account-status.enum";

export interface Tenant {
  id: string;
  name: string;
  legal_name: string | null;
  slug: string;
  business_category_id: string;
  timezone: string;
  locale: string;
  created_at: Date;
  updated_at: Date;
}

export interface TenantAccount {
  id: string;
  tenant_id: string;
  account_status: TenantAccountStatus;
  created_by_admin_id: string | null;
  activated_at: Date | null;
  suspended_at: Date | null;
  closed_at: Date | null;
  status_reason: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface TenantWithAccount {
  tenant: Tenant;
  account: TenantAccount;
}

export interface TenantCreateInput {
  name: string;
  legal_name?: string | null;
  slug: string;
  business_category_id: string;
  timezone?: string;
  locale?: string;
  created_by_admin_id?: string | null;
}

export interface TenantListQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy?: "name" | "created_at";
  sortOrder?: "asc" | "desc";
  accountStatus?: TenantAccountStatus;
  businessCategoryId?: string;
}

export interface TenantListResult {
  items: TenantWithAccount[];
  totalItems: number;
  page: number;
  limit: number;
  totalPages: number;
}