export const TenantMembershipStatus = {
  INVITED: "INVITED",
  ACTIVE: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  REMOVED: "REMOVED",
} as const;

export type TenantMembershipStatus =
  (typeof TenantMembershipStatus)[keyof typeof TenantMembershipStatus];
