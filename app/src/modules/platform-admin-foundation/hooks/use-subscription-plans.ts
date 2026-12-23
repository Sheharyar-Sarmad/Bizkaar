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
  PageResult,
  PlanCreateInput,
  SubscriptionPlan,
} from "../domain/platform-admin.types";

const ENDPOINT = "admin/dashboard/tenant/subscription";

export interface PlanListQuery {
  page: number;
  limit: number;
  search: string;
  sortBy: "created_at" | "name" | "price";
  sortOrder: "asc" | "desc";
  status: "" | "active" | "inactive";
  visibility: "" | "public" | "private";
}

export type PlanValues = Omit<
  PlanCreateInput,
  "created_by_admin_id"
>;

export function usePlans(query: PlanListQuery) {
  const params = {
    ...query,
    search: query.search || undefined,
    status: query.status || undefined,
    visibility: query.visibility || undefined,
  };

  return useQuery({
    queryKey: ["platform-admin", "plans", params],

    queryFn: async () =>
      (
        await apiClient.get<
          ApiSuccessResponse<PageResult<SubscriptionPlan>>
        >(ENDPOINT, { params })
      ).data,

    placeholderData: keepPreviousData,
  });
}

export function useSavePlan() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      values,
    }: {
      id?: string;
      values: PlanValues;
    }) => {
      const options = {
        headers: {
          "Content-Type": "application/json",
        },
      };

      const body = JSON.stringify(values);

      return id
        ? apiClient.patch(`${ENDPOINT}/${id}`, body, options)
        : apiClient.post(ENDPOINT, body, options);
    },

    onSuccess: async (_, variables) => {
      toast.success(
        variables.id
          ? "Subscription plan updated successfully."
          : "Subscription plan created successfully.",
      );

      await client.invalidateQueries({
        queryKey: ["platform-admin", "plans"],
      });
    },

    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to save subscription plan. Please try again.",
      );
    },
  });
}

export function useDeletePlan() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete(`${ENDPOINT}/${id}`),

    onSuccess: async () => {
      toast.success(
        "Subscription plan deleted successfully.",
      );

      await client.invalidateQueries({
        queryKey: ["platform-admin", "plans"],
      });
    },

    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to delete subscription plan. Please try again.",
      );
    },
  });
}