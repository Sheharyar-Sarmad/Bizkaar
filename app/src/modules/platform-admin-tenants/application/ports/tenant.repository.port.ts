import type {
  TenantCreateInput,
  TenantListQuery,
  TenantListResult,
  TenantWithAccount,
} from "../../domain/types/tenant.types";

import type {
  TenantMembership,
  TenantMembershipCreateInput,
} from "../../domain/tenant-membership.types";

export interface TenantRepositoryPort {
  list(query: TenantListQuery): Promise<TenantListResult>;

  findById(tenantId: string): Promise<TenantWithAccount | null>;

  create(input: TenantCreateInput): Promise<TenantWithAccount>;

  createOwnerMembership(
    input: TenantMembershipCreateInput,
  ): Promise<TenantMembership>;

  updateInvitationId(
    membershipId: string,
    invitationId: string,
  ): Promise<void>;
}
