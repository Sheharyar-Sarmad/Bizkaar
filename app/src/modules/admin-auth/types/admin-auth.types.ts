import type { AdminNotificationType } from
  "@/modules/admin-auth/constants/admin-auth.constants";

export interface VerifiedAdminIdentity {
  clerkUserId: string;
  email: string;
  emailVerified: true;
}

export interface AdminAccount {
  id: string;
  accountName: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  clerkUserId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminSession {
  id: string;
  adminId: string;
  expiresAt: Date;
  lastUsedAt: Date | null;
  createdAt: Date;
}

export interface CreateAdminSessionInput {
  adminId: string;
  tokenHash: string;
  expiresAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuthenticatedAdmin {
  account: AdminAccount;
  session: AdminSession;
}

export interface CreateAdminSessionResult {
  token: string;
  expiresAt: Date;
  account: AdminAccount;
  session: AdminSession;
}

export interface AdminNotification {
  id: string;
  adminId: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface AdminNotificationListInput {
  adminId: string;
  limit?: number;
  offset?: number;
}

export interface CreateAdminNotificationInput {
  adminId: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown> | null;
}