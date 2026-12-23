
"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "react-toastify";

import { apiClient } from "@/lib/api/api_base_interceptor";
import type { ApiSuccessResponse } from "@/lib/api/response";

import type {
  BusinessCategory,
  CategoryCreateInput,
  PageResult,
} from "../domain/platform-admin.types";

const ENDPOINT = "admin/dashboard/tenant/business/category";

export interface CategoryListQuery {
  page: number;
  limit: number;
  search: string;
  sortBy: "name" | "created_at";
  sortOrder: "asc" | "desc";
}

export type CategoryValues = Omit<
  CategoryCreateInput,
  "created_by_admin_id"
>;

export function useCategories({
  search,
  ...query
}: CategoryListQuery) {
  const params = {
    ...query,
    search: search || undefined,
  };

  return useQuery({
    queryKey: ["platform-admin", "categories", params],

    queryFn: async () =>
      (
        await apiClient.get<
          ApiSuccessResponse<PageResult<BusinessCategory>>
        >(ENDPOINT, { params })
      ).data,

    placeholderData: keepPreviousData,

    meta: {
      errorMessage: "Unable to load business categories.",
    },
  });
}

export function useSaveCategory() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      values,
    }: {
      id?: string;
      values: CategoryValues;
    }) => {
      const options = {
        headers: {
          "Content-Type": "application/json",
        },
      };

      const body = JSON.stringify(values);

      return id
        ? apiClient.patch(ENDPOINT, body, {
            ...options,
            params: { categoryId: id },
          })
        : apiClient.post(ENDPOINT, body, options);
    },

    onSuccess: async (_, variables) => {
      toast.success(
        variables.id
          ? "Business category updated successfully."
          : "Business category created successfully.",
      );

      await client.invalidateQueries({
        queryKey: ["platform-admin"],
      });
    },

    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to save business category. Please try again.",
      );
    },
  });
}

export function useDeleteCategory() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete(ENDPOINT, {
        params: { categoryId: id },
      }),

    onSuccess: async () => {
      toast.success(
        "Business category deleted successfully.",
      );

      await client.invalidateQueries({
        queryKey: ["platform-admin"],
      });
    },

    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to delete business category. Please try again.",
      );
    },
  });
}
