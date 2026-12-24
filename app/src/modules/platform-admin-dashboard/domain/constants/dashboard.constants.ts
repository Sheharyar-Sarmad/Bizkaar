export const DASHBOARD_ANALYTICS_PERIODS = [
  "7d",
  "30d",
  "90d",
  "12m",
] as const;

export const DEFAULT_DASHBOARD_PERIOD = "30d";

export const DASHBOARD_ACTIVITY_LIMIT = 10;

export const DASHBOARD_ACTIVITY_TYPES = {
  TENANT_REGISTERED: "TENANT_REGISTERED",
  TENANT_ACTIVATED: "TENANT_ACTIVATED",
  TENANT_SUSPENDED: "TENANT_SUSPENDED",
  SUBSCRIPTION_CREATED: "SUBSCRIPTION_CREATED",
  SUBSCRIPTION_RENEWED: "SUBSCRIPTION_RENEWED",
  SUBSCRIPTION_CANCELLED: "SUBSCRIPTION_CANCELLED",
  ADMIN_ACTION: "ADMIN_ACTION",
} as const;

export const PLATFORM_SERVICE_STATUSES = {
  OPERATIONAL: "operational",
  DEGRADED: "degraded",
  OUTAGE: "outage",
  UNKNOWN: "unknown",
} as const;

export const DASHBOARD_API_ENDPOINTS = {
  OVERVIEW: "/api/v1/admin/dashboard/overview",
  ANALYTICS: "/api/v1/admin/dashboard/analytic",
  ACTIVITY: "/api/v1/admin/dashboard/activity",
  HEALTH: "/api/v1/admin/dashboard/health",
} as const;