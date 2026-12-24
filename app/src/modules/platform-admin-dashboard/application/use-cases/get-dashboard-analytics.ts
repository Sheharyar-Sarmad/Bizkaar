import type {
  DashboardAnalyticsDTO,
  DashboardAnalyticsQueryDTO,
} from "../dto/dashboard-analytics.dto";

import type { DashboardRepository } from "../ports/dashboard.repository";

export function getDashboardAnalytics(
  repository: DashboardRepository,
  query: DashboardAnalyticsQueryDTO,
): Promise<DashboardAnalyticsDTO> {
  return repository.getAnalytics(query);
}