import type {
  DashboardRepository,
} from "../../application/ports/dashboard.repository";

import type {
  DashboardHealthProvider,
} from "../../application/ports/dashboard-health.provider";

import type {
  DashboardAnalyticsQueryDTO,
} from "../../application/dto/dashboard-analytics.dto";

import type {
  DashboardActivityQueryDTO,
} from "../../application/dto/dashboard-activity.dto";

import {
  getDashboardOverview,
} from "../../application/use-cases/get-dashboard-overview";

import {
  getDashboardAnalytics,
} from "../../application/use-cases/get-dashboard-analytics";

import {
  getDashboardActivity,
} from "../../application/use-cases/get-dashboard-activity";

import {
  getDashboardHealth,
} from "../../application/use-cases/get-dashboard-health";

export interface PlatformAdminDashboardDependencies {
  repository: DashboardRepository;
  healthProvider: DashboardHealthProvider;
}

export function createPlatformAdminDashboardService(
  dependencies: PlatformAdminDashboardDependencies,
) {
  const { repository, healthProvider } = dependencies;

  return {
    getOverview() {
      return getDashboardOverview(repository);
    },

    getAnalytics(query: DashboardAnalyticsQueryDTO) {
      return getDashboardAnalytics(repository, query);
    },

    getActivity(query: DashboardActivityQueryDTO) {
      return getDashboardActivity(repository, query);
    },

    getHealth() {
      return getDashboardHealth(healthProvider);
    },
  };
}

export type PlatformAdminDashboardService =
  ReturnType<typeof createPlatformAdminDashboardService>;