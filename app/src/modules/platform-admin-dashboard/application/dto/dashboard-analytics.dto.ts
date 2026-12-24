export type DashboardAnalyticsPeriod =
  | "7d"
  | "30d"
  | "90d"
  | "12m";

export interface DashboardAnalyticsQueryDTO {
  period?: DashboardAnalyticsPeriod;
  from?: Date;
  to?: Date;
}

export interface DashboardAnalyticsDTO {
  tenantGrowth: Array<{
    date: string;
    count: number;
  }>;

  userGrowth: Array<{
    date: string;
    count: number;
  }>;

  revenueTrend: Array<{
    date: string;
    amount: number;
  }>;

  subscriptionDistribution: Array<{
    plan: string;
    count: number;
  }>;
}