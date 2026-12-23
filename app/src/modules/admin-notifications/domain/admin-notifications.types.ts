export type AdminNotificationType =
  | "SYSTEM"
  | "TENANT"
  | "SUBSCRIPTION"
  | "SECURITY"
  | "ACCOUNT"
  | "PAYMENT"
  | "GENERAL";

export interface AdminNotification {
  id: string;
  admin_id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown>;
  is_read: boolean;
  read_at: Date | null;
  created_at: Date;
}

export interface AdminNotificationListQuery {
  page: number;
  limit: number;
  unreadOnly?: boolean;
  readOnly?: boolean;
}

export interface AdminNotificationPage {
  items: AdminNotification[];
  totalItems: number;
  unreadCount: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateAdminNotificationInput {
  admin_id: string;
  type: AdminNotificationType | string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

export interface AdminNotificationReadResult {
  notification: AdminNotification;
  unreadCount: number;
}