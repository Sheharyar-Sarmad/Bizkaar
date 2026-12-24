"use client";

import type {
  DashboardOverviewDTO,
} from "../application/dto/dashboard-overview.dto";

import { DASHBOARD_API_ENDPOINTS } from "../domain/constants/dashboard.constants";
import { useDashboardRequest } from "./use-dashboard-request";

export function useDashboardOverview() {
  return useDashboardRequest<DashboardOverviewDTO>(
    DASHBOARD_API_ENDPOINTS.OVERVIEW,
  );
}