import type {
  Tenant,
  TenantAccount,
} from "../../domain/types/tenant.types";

export interface TenantResponseDto {
  tenant: Tenant;
  account: TenantAccount;
}

export interface TenantListResponseDto {
  items: TenantResponseDto[];
  totalItems: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function toTenantResponseDto(
  tenant: Tenant,
  account: TenantAccount,
): TenantResponseDto {
  return {
    tenant,
    account,
  };
}