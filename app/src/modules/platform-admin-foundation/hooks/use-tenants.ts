
"use client";

import { useEffect } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";

import { apiClient } from "@/lib/api/api_base_interceptor";
import type { ApiSuccessResponse } from "@/lib/api/response";

import type {
  BusinessCategory,
  PageResult,
  Tenant,
} from "../domain/platform-admin.types";

export interface TenantListQuery {
  page: number;
  limit: number;
  search: string;
  sortOrder: "asc" | "desc";
}

const list = async <T>(
  endpoint: string,
  params: Record<string, string | number | undefined>,
) =>
  (
    await apiClient.get<ApiSuccessResponse<PageResult<T>>>(
      endpoint,
      { params },
    )
  ).data;

export function useTenants({
  search,
  ...query
}: TenantListQuery) {
  const params = {
    ...query,
    search: search || undefined,
  };

  const result = useQuery({
    queryKey: ["platform-admin", "tenants", params],

    queryFn: () =>
      list<Tenant>("admin/dashboard/tenant", params),

    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (result.isError) {
      toast.error(
        result.error instanceof Error
          ? result.error.message
          : "Unable to load tenants. Please try again.",
      );
    }
  }, [result.error, result.isError]);

  return result;
}

/** Category id to name. Limited to the API maximum of 100. */
export function useTenantCategoryNames() {
  const result = useQuery({
    queryKey: ["platform-admin", "category-names"],

    queryFn: () =>
      list<BusinessCategory>(
        "admin/dashboard/tenant/business/category",
        { page: 1, limit: 100 },
      ),

    select: (result) =>
      new Map(result.items.map((category) => [
        category.id,
        category.name,
      ])),
  });

  useEffect(() => {
    if (result.isError) {
      toast.error(
        result.error instanceof Error
          ? result.error.message
          : "Unable to load business category names.",
      );
    }
  }, [result.error, result.isError]);

  return result;
}
