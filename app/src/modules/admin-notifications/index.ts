import "server-only";

import { AdminNotificationsService } from
  "./application/admin-notifications.service";

import {
  postgresAdminNotificationsRepository,
} from "./infrastructure/postgres-admin-notifications.repository";

export const adminNotificationsService =
  new AdminNotificationsService(
    postgresAdminNotificationsRepository,
  );

export {
  AdminNotificationsService,
} from "./application/admin-notifications.service";

export {
  AdminNotificationError,
  AdminNotificationNotFoundError,
  AdminNotificationValidationError,
} from "./domain/admin-notifications.errors";

export type {
  AdminNotification,
  AdminNotificationType,
  AdminNotificationListQuery,
  AdminNotificationPage,
  CreateAdminNotificationInput,
} from "./domain/admin-notifications.types";