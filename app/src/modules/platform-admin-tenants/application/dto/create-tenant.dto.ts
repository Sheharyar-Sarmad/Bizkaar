import type { TenantCreateInput } from "../../domain/types/tenant.types";

export interface TenantOwnerDto {
  email: string;
  first_name: string;
  last_name: string;
}

export interface CreateTenantDto {
  name: string;
  legal_name?: string | null;
  slug: string;
  business_category_id: string;
  timezone?: string;
  locale?: string;
  /** Not accepted by the API until tenant_memberships exists. */
  owner?: TenantOwnerDto;
}

export type CreateTenantCommand = CreateTenantDto & {
  created_by_admin_id: string;
};

export function toTenantCreateInput(dto: CreateTenantCommand): TenantCreateInput {
  return {
    name: dto.name.trim(),
    legal_name: dto.legal_name?.trim() || null,
    slug: dto.slug.trim().toLowerCase(),
    business_category_id: dto.business_category_id,
    timezone: dto.timezone?.trim() || "Asia/Karachi",
    locale: dto.locale?.trim() || "en",
    created_by_admin_id: dto.created_by_admin_id,
  };
}