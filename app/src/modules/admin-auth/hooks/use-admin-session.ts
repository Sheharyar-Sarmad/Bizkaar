"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/api_base_interceptor";
import { adminAuthKeys } from "./admin-auth.keys";

import type { AdminSessionData } from "./admin-auth.hooks.types";
import type { ApiSuccessResponse } from "@/lib/api";

export function useAdminSession() {
  return useQuery({
    queryKey: adminAuthKeys.session(),

    queryFn: () =>
      apiClient.get<ApiSuccessResponse<AdminSessionData>>(
        "/admin/auth/session"
      ),

    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}