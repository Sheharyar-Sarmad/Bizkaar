"use client";

import type {
  DashboardAnalyticsDTO,
  DashboardAnalyticsQueryDTO,
} from "../application/dto/dashboard-analytics.dto";

import { useMemo } from "react";

import { DASHBOARD_API_ENDPOINTS } from "../domain/constants/dashboard.constants";
import { useDashboardRequest } from "./use-dashboard-request";

export function useDashboardAnalytics(
  query: DashboardAnalyticsQueryDTO = {},
) {
  const url = useMemo(() => {
    const params = new URLSearchParams();

    if (query.period) {
      params.set("period", query.period);
    }

    if (query.from) {
      params.set("from", query.from.toISOString());
    }

    if (query.to) {
      params.set("to", query.to.toISOString());
    }

    const search = params.toString();

    return search
      ? `${DASHBOARD_API_ENDPOINTS.ANALYTICS}?${search}`
      : DASHBOARD_API_ENDPOINTS.ANALYTICS;
  }, [query.period, query.from, query.to]);

  return useDashboardRequest<DashboardAnalyticsDTO>(url);
}