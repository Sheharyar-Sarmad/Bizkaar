"use client";

import { useCallback, useEffect, useState } from "react";

interface DashboardRequestState<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
}

export function useDashboardRequest<T>(url: string) {
  const [state, setState] = useState<DashboardRequestState<T>>({
    data: null,
    isLoading: true,
    error: null,
  });

  const [requestKey, setRequestKey] = useState(0);

  const refetch = useCallback(() => {
    setRequestKey((current) => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchDashboardData() {
      setState((current) => ({ ...current, isLoading: true, error: null }));

      try {
        const response = await fetch(url, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`Dashboard request failed (${response.status}).`);
        }

        // The API wraps results with successResponse, so unwrap "data".
        const body: unknown = await response.json();
        const data = (
          body && typeof body === "object" && "data" in body ? body.data : body
        ) as T;

        setState({ data, isLoading: false, error: null });
      } catch (error) {
        if (controller.signal.aborted) return;

        setState((current) => ({
          ...current,
          isLoading: false,
          error:
            error instanceof Error
              ? error.message
              : "An unexpected error occurred.",
        }));
      }
    }

    void fetchDashboardData();

    return () => controller.abort();
  }, [url, requestKey]);

  return { ...state, refetch };
}