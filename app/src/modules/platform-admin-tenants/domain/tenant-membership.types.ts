import type { TenantMembershipRole } from "./enums/tenant-membership-role.enum";
import type { TenantMembershipStatus } from "./enums/tenant-membership-status.enum";

export interface TenantMembership {
  id: string;
  tenant_id: string;
  clerk_user_id: string | null;
  email: string;
  first_name: string | null;
  last_name: string | null;
  role: TenantMembershipRole;
  status: TenantMembershipStatus;
  clerk_invitation_id: string | null;
  invited_by_admin_id: string | null;
  invited_at: Date;
  accepted_at: Date | null;
  suspended_at: Date | null;
  removed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface TenantOwnerInput {
  email: string;
  first_name: string;
  last_name: string;
}

export interface TenantMembershipCreateInput {
  tenant_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: TenantMembershipRole;
  invited_by_admin_id: string;
}

export interface TenantMembershipInvitationUpdate {
  membership_id: string;
  clerk_invitation_id: string;
}
