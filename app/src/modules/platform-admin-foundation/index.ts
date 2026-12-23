
import "server-only";

import { PlatformAdminService } from "./application/platform-admin.service";
import { postgresPlatformAdminRepository } from "./infrastructure/postgres-platform-admin.repository";

export const platformAdminService = new PlatformAdminService(
  postgresPlatformAdminRepository,
);

export {
  PlatformAdminService,
} from "./application/platform-admin.service";

export {
  PlatformAdminError,
  PlatformAdminNotFoundError,
  PlatformAdminConflictError,
  PlatformAdminValidationError,
} from "./domain/platform-admin.errors";

export type {
  BusinessCategory,
  SubscriptionPlan,
  Tenant,
  TenantAccount,
  TenantSubscription,
  PageQuery,
  PageResult,
  CategoryCreateInput,
  CategoryUpdateInput,
  PlanCreateInput,
  PlanUpdateInput,
  TenantCreateInput,
  TenantSubscriptionCreateInput,
} from "./domain/platform-admin.types";
