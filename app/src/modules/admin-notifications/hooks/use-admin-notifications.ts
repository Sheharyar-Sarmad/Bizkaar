"use client";

import { keepPreviousData, useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

import { apiClient } from "@/lib/api/api_base_interceptor";
import type { ApiSuccessResponse } from "@/lib/api/response";
import type { AdminNotification, AdminNotificationPage } from "../domain/admin-notifications.types";

const ENDPOINT = "admin/dashboard/notifications";
const KEY = ["admin-notifications"] as const;
const READ_KEY = [...KEY, "read"] as const;
const DELETE_KEY = [...KEY, "delete"] as const;

export type NotificationFilter = "all" | "unread" | "read";

export function useAdminNotifications(
  { page, limit, filter = "all" }: { page: number; limit: number; filter?: NotificationFilter },
  enabled = true,
) {
  return useQuery({
    queryKey: [...KEY, "list", page, limit, filter],
    queryFn: async (): Promise<AdminNotificationPage> => {
      const { data } = await apiClient.get<ApiSuccessResponse<AdminNotificationPage>>(ENDPOINT, {
        params: { page, limit, unreadOnly: filter === "unread", readOnly: filter === "read" },
      });
      // JSON carries dates as strings; restore them to match AdminNotification.
      const items = data.items.map((item): AdminNotification => ({
        ...item,
        created_at: new Date(item.created_at),
        read_at: item.read_at ? new Date(item.read_at) : null,
      }));
      return { ...data, items };
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdminUnreadCount() {
  return useQuery({
    queryKey: [...KEY, "unread-count"],
    queryFn: async () =>
      (await apiClient.get<ApiSuccessResponse<{ unreadCount: number }>>(`${ENDPOINT}/unread-count`)).data.unreadCount,
    refetchInterval: 60_000,
  });
}

export function useAdminNotificationActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: KEY });
  const fail = (message: string) => () => {
    toast.error(message);
    return refresh();
  };

  const read = useMutation({
    mutationKey: READ_KEY,
    mutationFn: (id: string) => apiClient.patch(`${ENDPOINT}/${encodeURIComponent(id)}/read`),
    onSuccess: refresh,
    onError: fail("Unable to mark the notification as read."),
  });
  const remove = useMutation({
    mutationKey: DELETE_KEY,
    mutationFn: (id: string) => apiClient.delete(`${ENDPOINT}/${encodeURIComponent(id)}`),
    onSuccess: async () => {
      toast.success("Notification deleted.");
      await refresh();
    },
    onError: fail("Unable to delete the notification."),
  });
  const readAll = useMutation({
    mutationKey: [...KEY, "read-all"],
    mutationFn: () => apiClient.patch(`${ENDPOINT}/read-all`),
    onSuccess: async () => {
      toast.success("All notifications marked as read.");
      await refresh();
    },
    onError: fail("Unable to mark notifications as read."),
  });

  // Shared across the dropdown and the page, so one row cannot be submitted twice.
  const readingIds = useMutationState({
    filters: { mutationKey: READ_KEY, status: "pending" },
    select: (mutation) => mutation.state.variables as string,
  });
  const deletingIds = useMutationState({
    filters: { mutationKey: DELETE_KEY, status: "pending" },
    select: (mutation) => mutation.state.variables as string,
  });

  return {
    readingIds,
    deletingIds,
    markAsRead: (id: string) => read.mutate(id),
    remove: (id: string) => remove.mutate(id),
    markAllAsRead: () => readAll.mutate(),
    isMarkingAll: readAll.isPending,
  };
}