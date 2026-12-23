import type {
  AdminNotification,
  AdminNotificationListQuery,
  AdminNotificationPage,
  CreateAdminNotificationInput,
} from "./admin-notifications.types";

export interface AdminNotificationsRepository {
  list(
    adminId: string,
    query: AdminNotificationListQuery,
  ): Promise<AdminNotificationPage>;

  getUnreadCount(adminId: string): Promise<number>;

  markAsRead(
    adminId: string,
    notificationId: string,
  ): Promise<AdminNotification | null>;

  markAllAsRead(adminId: string): Promise<number>;

  delete(
    adminId: string,
    notificationId: string,
  ): Promise<boolean>;

  create(
    input: CreateAdminNotificationInput,
  ): Promise<AdminNotification>;
}