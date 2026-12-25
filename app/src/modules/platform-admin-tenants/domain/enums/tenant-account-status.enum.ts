export const TenantAccountStatus = {
  PENDING: "PENDING",
  ACTIVE: "ACTIVE",
  SUSPENDED: "SUSPENDED",
  CLOSED: "CLOSED",
} as const;

export type TenantAccountStatus =
  (typeof TenantAccountStatus)[keyof typeof TenantAccountStatus];

export const TENANT_ACCOUNT_STATUSES = Object.values(
  TenantAccountStatus,
) as TenantAccountStatus[];

export function isTenantAccountStatus(
  value: string,
): value is TenantAccountStatus {
  return TENANT_ACCOUNT_STATUSES.includes(
    value as TenantAccountStatus,
  );
}