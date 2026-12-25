"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/api_base_interceptor";
import type { ApiSuccessResponse } from "@/lib/api/response";

import type { TenantWithAccount } from "../domain/types/tenant.types";

import {
  TENANT_API_ENDPOINTS,
  TENANT_QUERY_KEYS,
} from "../constants/tenant.constants";

export function useTenant(tenantId: string | undefined) {
  return useQuery({
    queryKey: TENANT_QUERY_KEYS.detail(tenantId ?? ""),

    queryFn: async () => {
      if (!tenantId) {
        throw new Error("Tenant ID is required.");
      }

      const response = await apiClient.get<
        ApiSuccessResponse<TenantWithAccount>
      >(`${TENANT_API_ENDPOINTS.collection}/${tenantId}`);

      return response.data;
    },

    enabled: Boolean(tenantId),

    staleTime: 30_000,

    meta: {
      errorMessage: "Unable to load tenant details.",
    },
  });
}