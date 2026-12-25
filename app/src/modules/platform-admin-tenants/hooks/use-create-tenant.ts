"use client";

import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "react-toastify";

import { apiClient } from "@/lib/api/api_base_interceptor";
import type { ApiSuccessResponse } from "@/lib/api/response";

import type {
  TenantWithAccount,
} from "../domain/types/tenant.types";

import type {
  CreateTenantDto,
} from "../application/dto/create-tenant.dto";

import {
  TENANT_API_ENDPOINTS,
  TENANT_QUERY_KEYS,
} from "../constants/tenant.constants";

export type CreateTenantValues = CreateTenantDto;

export function useCreateTenant() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      values: CreateTenantValues,
    ) => {
      const response = await apiClient.post<
        ApiSuccessResponse<TenantWithAccount>
      >(
        TENANT_API_ENDPOINTS.collection,
        JSON.stringify(values),
        {
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      return response.data;
    },

    onSuccess: async () => {
      toast.success("Tenant created successfully.");

      await queryClient.invalidateQueries({
        queryKey: TENANT_QUERY_KEYS.all,
      });
    },

    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to create tenant. Please try again.",
      );
    },
  });
}