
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
} from "./platform-admin.types";

export interface PlatformAdminRepository {
  listCategories(query: PageQuery): Promise<PageResult<BusinessCategory>>;
  getCategory(id: string): Promise<BusinessCategory | null>;
  createCategory(input: CategoryCreateInput): Promise<BusinessCategory>;
  updateCategory(id: string, input: CategoryUpdateInput): Promise<BusinessCategory>;
  deleteCategory(id: string): Promise<void>;

  listPlans(query: PageQuery): Promise<PageResult<SubscriptionPlan>>;
  getPlan(id: string): Promise<SubscriptionPlan | null>;
  createPlan(input: PlanCreateInput): Promise<SubscriptionPlan>;
  updatePlan(id: string, input: PlanUpdateInput): Promise<SubscriptionPlan>;
  deletePlan(id: string): Promise<void>;

  listTenants(query: PageQuery): Promise<PageResult<Tenant>>;
  getTenant(id: string): Promise<Tenant | null>;
  createTenant(input: TenantCreateInput): Promise<{
    tenant: Tenant;
    account: TenantAccount;
  }>;

  listTenantSubscriptions(
    tenantId: string,
    query: PageQuery,
  ): Promise<PageResult<TenantSubscription>>;

  createTenantSubscription(
    input: TenantSubscriptionCreateInput,
  ): Promise<TenantSubscription>;
}
