
export type AccountStatus = "PENDING" | "ACTIVE" | "SUSPENDED" | "CLOSED";

export type SubscriptionStatus =
  | "PENDING"
  | "TRIALING"
  | "ACTIVE"
  | "PAST_DUE"
  | "CANCELLED"
  | "EXPIRED";

export type BillingInterval = "MONTHLY" | "YEARLY" | "ONE_TIME";

export interface BusinessCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  thumbnail_url: string | null;
  is_active: boolean;
  display_order: number;
  created_by_admin_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: string;
  currency: string;
  billing_interval: BillingInterval;
  billing_interval_count: number;
  is_active: boolean;
  is_public: boolean;
  display_order: number;
  created_by_admin_id: string | null;
  created_at: Date;
  updated_at: Date;
}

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
  account_status: AccountStatus;
  created_by_admin_id: string | null;
  activated_at: Date | null;
  suspended_at: Date | null;
  closed_at: Date | null;
  status_reason: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface TenantSubscription {
  id: string;
  tenant_id: string;
  plan_id: string;
  status: SubscriptionStatus;
  price_snapshot: string;
  currency_snapshot: string;
  billing_interval_snapshot: BillingInterval;
  billing_interval_count_snapshot: number;
  current_period_start: Date | null;
  current_period_end: Date | null;
  trial_start: Date | null;
  trial_end: Date | null;
  activated_at: Date | null;
  cancelled_at: Date | null;
  ended_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface PageQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy?: "created_at" | "name" | "price";
  sortOrder?: "asc" | "desc";
  status?: "active" | "inactive";
  visibility?: "public" | "private";
}

export interface PageResult<T> {
  items: T[];
  totalItems: number;
}

export interface CategoryCreateInput {
  name: string;
  slug: string;
  description?: string | null;
  thumbnail_url?: string | null;
  is_active?: boolean;
  display_order?: number;
  created_by_admin_id?: string | null;
}

export interface CategoryUpdateInput {
  name?: string;
  slug?: string;
  description?: string | null;
  thumbnail_url?: string | null;
  is_active?: boolean;
  display_order?: number;
}

export interface PlanCreateInput {
  name: string;
  slug: string;
  description?: string | null;
  price: number;
  currency?: string;
  billing_interval: BillingInterval;
  billing_interval_count?: number;
  is_active?: boolean;
  is_public?: boolean;
  display_order?: number;
  created_by_admin_id?: string | null;
}

export interface PlanUpdateInput {
  name?: string;
  slug?: string;
  description?: string | null;
  price?: number;
  currency?: string;
  billing_interval?: BillingInterval;
  billing_interval_count?: number;
  is_active?: boolean;
  is_public?: boolean;
  display_order?: number;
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

export interface TenantSubscriptionCreateInput {
  tenant_id: string;
  plan_id: string;
}
