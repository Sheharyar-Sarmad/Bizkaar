import "server-only";

import type {
  AdminNotificationsRepository,
} from "../domain/admin-notifications.repository";

import type {
  AdminNotificationListQuery,
  CreateAdminNotificationInput,
} from "../domain/admin-notifications.types";

import {
  AdminNotificationNotFoundError,
  AdminNotificationValidationError,
} from "../domain/admin-notifications.errors";

function validateAdminId(adminId: string): void {
  if (!adminId?.trim()) {
    throw new AdminNotificationValidationError(
      "Admin ID is required.",
    );
  }
}

function validateNotificationId(id: string): void {
  if (!id?.trim()) {
    throw new AdminNotificationValidationError(
      "Notification ID is required.",
    );
  }
}

function validateListQuery(
  query: AdminNotificationListQuery,
): void {
  if (!Number.isSafeInteger(query.page) || query.page < 1) {
    throw new AdminNotificationValidationError(
      "Page must be a positive integer.",
    );
  }

  if (
    !Number.isSafeInteger(query.limit) ||
    query.limit < 1 ||
    query.limit > 100
  ) {
    throw new AdminNotificationValidationError(
      "Limit must be between 1 and 100.",
    );
  }
}

export class AdminNotificationsService {
  constructor(
    private readonly repository: AdminNotificationsRepository,
  ) {}

  public list(
    adminId: string,
    query: AdminNotificationListQuery,
  ) {
    validateAdminId(adminId);
    validateListQuery(query);

    return this.repository.list(adminId, query);
  }

  public getUnreadCount(adminId: string) {
    validateAdminId(adminId);

    return this.repository.getUnreadCount(adminId);
  }

  public async markAsRead(
    adminId: string,
    notificationId: string,
  ) {
    validateAdminId(adminId);
    validateNotificationId(notificationId);

    const notification = await this.repository.markAsRead(
      adminId,
      notificationId,
    );

    if (!notification) {
      throw new AdminNotificationNotFoundError();
    }

    const unreadCount =
      await this.repository.getUnreadCount(adminId);

    return {
      notification,
      unreadCount,
    };
  }

  public async markAllAsRead(adminId: string) {
    validateAdminId(adminId);

    const updatedCount =
      await this.repository.markAllAsRead(adminId);

    return {
      updatedCount,
      unreadCount: await this.repository.getUnreadCount(adminId),
    };
  }

  public async delete(
    adminId: string,
    notificationId: string,
  ) {
    validateAdminId(adminId);
    validateNotificationId(notificationId);

    const deleted = await this.repository.delete(
      adminId,
      notificationId,
    );

    if (!deleted) {
      throw new AdminNotificationNotFoundError();
    }

    return {
      deleted: true,
      unreadCount: await this.repository.getUnreadCount(adminId),
    };
  }

  public async create(input: CreateAdminNotificationInput) {
    validateAdminId(input.admin_id);

    if (!input.type?.trim()) {
      throw new AdminNotificationValidationError(
        "Notification type is required.",
      );
    }

    if (!input.title?.trim()) {
      throw new AdminNotificationValidationError(
        "Notification title is required.",
      );
    }

    if (!input.message?.trim()) {
      throw new AdminNotificationValidationError(
        "Notification message is required.",
      );
    }

    if (input.title.length > 200) {
      throw new AdminNotificationValidationError(
        "Notification title cannot exceed 200 characters.",
      );
    }

    if (input.type.length > 50) {
      throw new AdminNotificationValidationError(
        "Notification type cannot exceed 50 characters.",
      );
    }

    return this.repository.create(input);
  }
}