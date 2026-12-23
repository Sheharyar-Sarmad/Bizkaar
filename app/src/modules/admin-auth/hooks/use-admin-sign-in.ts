"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/api_base_interceptor";
import { adminAuthKeys } from "./admin-auth.keys";

import type { AdminSignInData } from "./admin-auth.hooks.types";
import type { ApiSuccessResponse } from "@/lib/api";

export function useAdminSignIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiClient.post<ApiSuccessResponse<AdminSignInData>>(
        "/admin/auth/sign-in"
      ),

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: adminAuthKeys.session(),
      });
    },
  });
}