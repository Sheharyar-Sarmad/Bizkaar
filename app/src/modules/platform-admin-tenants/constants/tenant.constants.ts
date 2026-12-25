export const TENANT_API_ENDPOINTS = {
  collection: "admin/dashboard/tenant",
  categories: "admin/dashboard/tenant/business/category",
} as const;

export const TENANT_QUERY_KEYS = {
  all: ["platform-admin", "tenants"] as const,

  lists: () =>
    [...TENANT_QUERY_KEYS.all, "list"] as const,

  list: (params: Record<string, unknown>) =>
    [...TENANT_QUERY_KEYS.lists(), params] as const,

  details: () =>
    [...TENANT_QUERY_KEYS.all, "detail"] as const,

  detail: (tenantId: string) =>
    [...TENANT_QUERY_KEYS.details(), tenantId] as const,
} as const;

export const TENANT_LIST_DEFAULTS = {
  page: 1,
  limit: 10,
  sortBy: "created_at",
  sortOrder: "desc",
} as const;

export const TENANT_LIST_LIMITS = {
  minimum: 1,
  maximum: 100,
  default: 10,
  maximumSearchLength: 150,
} as const;

export const TENANT_ACCOUNT_STATUS_LABELS = {
  PENDING: "Pending",
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  CLOSED: "Closed",
} as const;

export const TENANT_DEFAULT_SETTINGS = {
  timezone: "Asia/Karachi",
  locale: "en",
} as const;