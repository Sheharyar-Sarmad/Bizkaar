"use client";

import { useMutation } from "@tanstack/react-query";

import { apiClient } from "@/lib/api/api_base_interceptor";

import type {
  AdminRegistrationInput,
  AdminSignUpData,
} from "./admin-auth.hooks.types";

import type { ApiSuccessResponse } from "@/lib/api";

export function useAdminSignUp() {
  return useMutation({
    mutationFn: (input: AdminRegistrationInput) =>
      apiClient.post<ApiSuccessResponse<AdminSignUpData>>(
        "/admin/auth/sign-up",
        JSON.stringify(input),
        {
          headers: {
            "Content-Type": "application/json",
          },
        }
      ),
  });
}