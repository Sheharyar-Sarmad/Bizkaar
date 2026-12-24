import type {
  DashboardOverviewDTO,
} from "../dto/dashboard-overview.dto";

import type {
  DashboardAnalyticsDTO,
  DashboardAnalyticsQueryDTO,
} from "../dto/dashboard-analytics.dto";

import type {
  DashboardActivityDTO,
  DashboardActivityQueryDTO,
} from "../dto/dashboard-activity.dto";

export interface DashboardRepository {
  getOverview(): Promise<DashboardOverviewDTO>;

  getAnalytics(
    query: DashboardAnalyticsQueryDTO,
  ): Promise<DashboardAnalyticsDTO>;

  getActivity(
    query: DashboardActivityQueryDTO,
  ): Promise<DashboardActivityDTO>;
}