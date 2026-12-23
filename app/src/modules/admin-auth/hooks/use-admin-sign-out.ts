"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/api_base_interceptor";
import { adminAuthKeys } from "./admin-auth.keys";

import type { ApiSuccessResponse } from "@/lib/api";

export function useAdminSignOut() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiClient.post<ApiSuccessResponse<null>>(
        "/admin/auth/sign-out"
      ),

    onSuccess: async () => {
      queryClient.removeQueries({
        queryKey: adminAuthKeys.session(),
      });

      await queryClient.invalidateQueries({
        queryKey: adminAuthKeys.all,
      });
    },
  });
}