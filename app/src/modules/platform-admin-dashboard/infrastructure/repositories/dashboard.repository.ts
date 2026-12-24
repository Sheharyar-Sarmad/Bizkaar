import type {
  DashboardRepository,
} from "../../application/ports/dashboard.repository";

import type {
  DashboardOverviewDTO,
} from "../../application/dto/dashboard-overview.dto";

import type {
  DashboardAnalyticsDTO,
  DashboardAnalyticsQueryDTO,
} from "../../application/dto/dashboard-analytics.dto";

import type {
  DashboardActivityDTO,
  DashboardActivityQueryDTO,
} from "../../application/dto/dashboard-activity.dto";

export interface DashboardReadModel {
  getOverview(): Promise<DashboardOverviewDTO>;

  getAnalytics(
    query: DashboardAnalyticsQueryDTO,
  ): Promise<DashboardAnalyticsDTO>;

  getActivity(
    query: DashboardActivityQueryDTO,
  ): Promise<DashboardActivityDTO>;
}

export class DashboardRepositoryImpl
  implements DashboardRepository
{
  constructor(
    private readonly readModel: DashboardReadModel,
  ) {}

  async getOverview(): Promise<DashboardOverviewDTO> {
    return this.readModel.getOverview();
  }

  async getAnalytics(
    query: DashboardAnalyticsQueryDTO,
  ): Promise<DashboardAnalyticsDTO> {
    return this.readModel.getAnalytics(query);
  }

  async getActivity(
    query: DashboardActivityQueryDTO,
  ): Promise<DashboardActivityDTO> {
    return this.readModel.getActivity(query);
  }
}