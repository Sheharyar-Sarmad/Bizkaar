"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/api_base_interceptor";
import type { ApiSuccessResponse } from "@/lib/api/response";

import type { TenantListResult } from "../domain/types/tenant.types";
import type { TenantListQueryDto } from "../application/dto/tenant-list-query.dto";

import {
  TENANT_API_ENDPOINTS,
  TENANT_QUERY_KEYS,
} from "../constants/tenant.constants";

import {
  normalizeTenantListQuery,
} from "../application/dto/tenant-list-query.dto";

export function useTenants(query: TenantListQueryDto) {
  const normalizedQuery = normalizeTenantListQuery(query);

  const params = {
    ...normalizedQuery,
    accountStatus: normalizedQuery.accountStatus,
    businessCategoryId: normalizedQuery.businessCategoryId,
  };

  return useQuery({
    queryKey: TENANT_QUERY_KEYS.list(params),

    queryFn: async () => {
      const response = await apiClient.get<
        ApiSuccessResponse<TenantListResult>
      >(TENANT_API_ENDPOINTS.collection, {
        params,
      });

      return response.data;
    },

    placeholderData: keepPreviousData,

    staleTime: 30_000,

    meta: {
      errorMessage: "Unable to load tenants. Please try again.",
    },
  });
}