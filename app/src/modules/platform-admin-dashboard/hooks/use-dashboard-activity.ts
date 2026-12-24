"use client";

import { useMemo } from "react";

import type {
  DashboardActivityDTO,
  DashboardActivityQueryDTO,
} from "../application/dto/dashboard-activity.dto";

import { DASHBOARD_API_ENDPOINTS } from "../domain/constants/dashboard.constants";
import { useDashboardRequest } from "./use-dashboard-request";

export function useDashboardActivity(
  query: DashboardActivityQueryDTO = {},
) {
  const url = useMemo(() => {
    const params = new URLSearchParams();

    if (query.limit !== undefined) {
      params.set("limit", String(query.limit));
    }

    if (query.cursor) {
      params.set("cursor", query.cursor);
    }

    const search = params.toString();

    return search
      ? `${DASHBOARD_API_ENDPOINTS.ACTIVITY}?${search}`
      : DASHBOARD_API_ENDPOINTS.ACTIVITY;
  }, [query.limit, query.cursor]);

  return useDashboardRequest<DashboardActivityDTO>(url);
}