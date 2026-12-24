"use client";

import type {
  DashboardHealthDTO,
} from "../application/dto/dashboard-health.dto";

import { DASHBOARD_API_ENDPOINTS } from "../domain/constants/dashboard.constants";
import { useDashboardRequest } from "./use-dashboard-request";

export function useDashboardHealth() {
  return useDashboardRequest<DashboardHealthDTO>(
    DASHBOARD_API_ENDPOINTS.HEALTH,
  );
}