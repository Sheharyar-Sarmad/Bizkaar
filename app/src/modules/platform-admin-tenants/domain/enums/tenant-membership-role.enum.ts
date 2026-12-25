export const TenantMembershipRole = {
  OWNER: "OWNER",
  ADMIN: "ADMIN",
  MEMBER: "MEMBER",
} as const;

export type TenantMembershipRole =
  (typeof TenantMembershipRole)[keyof typeof TenantMembershipRole];
