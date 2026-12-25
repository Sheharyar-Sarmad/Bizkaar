import type { TenantAccountStatus } from "../../domain/enums/tenant-account-status.enum";

import type {
  TenantListQuery,
} from "../../domain/types/tenant.types";

export interface TenantListQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: "name" | "created_at";
  sortOrder?: "asc" | "desc";
  accountStatus?: TenantAccountStatus;
  businessCategoryId?: string;
}

export function normalizeTenantListQuery(
  query: TenantListQueryDto,
): TenantListQuery {
  return {
    page: Math.max(1, Math.floor(query.page ?? 1)),
    limit: Math.min(
      100,
      Math.max(1, Math.floor(query.limit ?? 10)),
    ),
    search: query.search?.trim() || undefined,
    sortBy: query.sortBy ?? "created_at",
    sortOrder: query.sortOrder ?? "desc",
    accountStatus: query.accountStatus,
    businessCategoryId: query.businessCategoryId,
  };
}