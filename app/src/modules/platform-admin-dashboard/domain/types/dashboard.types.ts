export type DashboardPeriod =
  | "7d"
  | "30d"
  | "90d"
  | "12m";

export type DashboardActivityEvent =
  | "TENANT_REGISTERED"
  | "TENANT_ACTIVATED"
  | "TENANT_SUSPENDED"
  | "SUBSCRIPTION_CREATED"
  | "SUBSCRIPTION_RENEWED"
  | "SUBSCRIPTION_CANCELLED"
  | "ADMIN_ACTION";

export type DashboardStatus =
  | "operational"
  | "degraded"
  | "outage"
  | "unknown";

export interface DashboardDateRange {
  from: Date;
  to: Date;
}

export interface DashboardFilter {
  period?: DashboardPeriod;
  dateRange?: DashboardDateRange;
}
