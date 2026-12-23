
import "server-only";

import type { PlatformAdminRepository } from "../domain/platform-admin.repository";

import type {
  CategoryCreateInput,
  CategoryUpdateInput,
  PageQuery,
  PlanCreateInput,
  PlanUpdateInput,
  TenantCreateInput,
  TenantSubscriptionCreateInput,
} from "../domain/platform-admin.types";

import {
  PlatformAdminNotFoundError,
  PlatformAdminValidationError,
} from "../domain/platform-admin.errors";

import {
  platformAdminCache,
} from "../infrastructure/platform-admin.cache";

// ============================================================
// VALIDATION HELPERS
// ============================================================

function validatePage(query: PageQuery): void {
  if (!Number.isSafeInteger(query.page) || query.page < 1) {
    throw new PlatformAdminValidationError(
      "Page must be a positive integer.",
    );
  }

  if (
    !Number.isSafeInteger(query.limit) ||
    query.limit < 1 ||
    query.limit > 100
  ) {
    throw new PlatformAdminValidationError(
      "Limit must be between 1 and 100.",
    );
  }
}

function requiredText(value: string, field: string): void {
  if (!value?.trim()) {
    throw new PlatformAdminValidationError(
      `${field} is required.`,
    );
  }
}

function validateSlug(slug: string): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new PlatformAdminValidationError(
      "Slug must contain lowercase letters, numbers and single hyphens.",
    );
  }
}

function validateThumbnailUrl(url?: string | null): void {
  if (url === undefined || url === null) {
    return;
  }

  if (!url.trim()) {
    throw new PlatformAdminValidationError(
      "Thumbnail URL cannot be empty.",
    );
  }

  let parsed: URL;

  try {
    parsed = new URL(url);
  } catch {
    throw new PlatformAdminValidationError(
      "Thumbnail URL must be a valid URL.",
    );
  }

  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== "res.cloudinary.com" ||
    parsed.username ||
    parsed.password
  ) {
    throw new PlatformAdminValidationError(
      "Thumbnail URL must be a valid HTTPS Cloudinary URL.",
    );
  }
}

function validatePrice(price: number): void {
  if (!Number.isFinite(price) || price < 0) {
    throw new PlatformAdminValidationError(
      "Price must be a non-negative number.",
    );
  }
}

// ============================================================
// PLATFORM ADMIN SERVICE
// ============================================================

export class PlatformAdminService {
  constructor(
    private readonly repository: PlatformAdminRepository,
  ) {}

  // ==========================================================
  // BUSINESS CATEGORIES
  // ==========================================================

  public listCategories(query: PageQuery) {
    validatePage(query);

    return platformAdminCache.getOrLoad(
      "categories",
      `list:${JSON.stringify(query)}`,
      () => this.repository.listCategories(query),
    );
  }

  public getCategory(id: string) {
    requiredText(id, "Category ID");

    return platformAdminCache.getOrLoad(
      "categories",
      `item:${id}`,
      async () => {
        const category = await this.repository.getCategory(id);

        if (!category) {
          throw new PlatformAdminNotFoundError(
            "Business category",
          );
        }

        return category;
      },
    );
  }

  public async createCategory(input: CategoryCreateInput) {
    requiredText(input.name, "Category name");
    requiredText(input.slug, "Category slug");

    validateSlug(input.slug);
    validateThumbnailUrl(input.thumbnail_url);

    const result = await this.repository.createCategory(input);

    await platformAdminCache.invalidate("categories");

    return result;
  }

  public async updateCategory(
    id: string,
    input: CategoryUpdateInput,
  ) {
    requiredText(id, "Category ID");

    if (input.name !== undefined) {
      requiredText(input.name, "Category name");
    }

    if (input.slug !== undefined) {
      requiredText(input.slug, "Category slug");
      validateSlug(input.slug);
    }

    validateThumbnailUrl(input.thumbnail_url);

    const result = await this.repository.updateCategory(id, input);

    await platformAdminCache.invalidate("categories");

    return result;
  }

  public async deleteCategory(id: string): Promise<void> {
    requiredText(id, "Category ID");

    await this.repository.deleteCategory(id);

    await platformAdminCache.invalidate("categories");
  }

  // ==========================================================
  // SUBSCRIPTION PLANS
  // ==========================================================

  public listPlans(query: PageQuery) {
    validatePage(query);

    return platformAdminCache.getOrLoad(
      "plans",
      `list:${JSON.stringify(query)}`,
      () => this.repository.listPlans(query),
    );
  }

  public getPlan(id: string) {
    requiredText(id, "Plan ID");

    return platformAdminCache.getOrLoad(
      "plans",
      `item:${id}`,
      async () => {
        const plan = await this.repository.getPlan(id);

        if (!plan) {
          throw new PlatformAdminNotFoundError(
            "Subscription plan",
          );
        }

        return plan;
      },
    );
  }

  public async createPlan(input: PlanCreateInput) {
    requiredText(input.name, "Plan name");
    requiredText(input.slug, "Plan slug");

    validateSlug(input.slug);
    validatePrice(input.price);

    const result = await this.repository.createPlan(input);

    await platformAdminCache.invalidate("plans");

    return result;
  }

  public async updatePlan(
    id: string,
    input: PlanUpdateInput,
  ) {
    requiredText(id, "Plan ID");

    if (input.name !== undefined) {
      requiredText(input.name, "Plan name");
    }

    if (input.slug !== undefined) {
      requiredText(input.slug, "Plan slug");
      validateSlug(input.slug);
    }

    if (input.price !== undefined) {
      validatePrice(input.price);
    }

    const result = await this.repository.updatePlan(id, input);

    await platformAdminCache.invalidate("plans");

    return result;
  }

  public async deletePlan(id: string): Promise<void> {
    requiredText(id, "Plan ID");

    await this.repository.deletePlan(id);

    await platformAdminCache.invalidate("plans");
  }

  // ==========================================================
  // TENANTS
  // ==========================================================

  public listTenants(query: PageQuery) {
    validatePage(query);

    return platformAdminCache.getOrLoad(
      "tenants",
      `list:${JSON.stringify(query)}`,
      () => this.repository.listTenants(query),
    );
  }

  public getTenant(id: string) {
    requiredText(id, "Tenant ID");

    return platformAdminCache.getOrLoad(
      "tenants",
      `item:${id}`,
      async () => {
        const tenant = await this.repository.getTenant(id);

        if (!tenant) {
          throw new PlatformAdminNotFoundError("Tenant");
        }

        return tenant;
      },
    );
  }

  public async createTenant(input: TenantCreateInput) {
    requiredText(input.name, "Tenant name");
    requiredText(input.slug, "Tenant slug");
    requiredText(
      input.business_category_id,
      "Business category ID",
    );

    validateSlug(input.slug);

    const result = await this.repository.createTenant(input);

    await platformAdminCache.invalidate(
      "tenants",
      "categories",
    );

    return result;
  }

  // ==========================================================
  // TENANT SUBSCRIPTIONS
  // ==========================================================

  public listTenantSubscriptions(
    tenantId: string,
    query: PageQuery,
  ) {
    requiredText(tenantId, "Tenant ID");
    validatePage(query);

    return platformAdminCache.getOrLoad(
      "tenant-subscriptions",
      `tenant:${tenantId}:list:${JSON.stringify(query)}`,
      () => this.repository.listTenantSubscriptions(
        tenantId,
        query,
      ),
    );
  }

  public async createTenantSubscription(
    input: TenantSubscriptionCreateInput,
  ) {
    requiredText(input.tenant_id, "Tenant ID");
    requiredText(input.plan_id, "Plan ID");

    const result =
      await this.repository.createTenantSubscription(input);

    await platformAdminCache.invalidate(
      "tenant-subscriptions",
      "tenants",
    );

    return result;
  }
}
