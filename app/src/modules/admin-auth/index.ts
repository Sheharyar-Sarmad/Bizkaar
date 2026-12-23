import "server-only";

export {
  ADMIN_AUTH_CONSTANTS,
  ADMIN_AUTH_ERROR_CODES,
  ADMIN_NOTIFICATION_TYPES,
} from "./constants/admin-auth.constants";

export type {
  AdminNotificationType,
} from "./constants/admin-auth.constants";

export {
  adminAuthRepository,
  AdminAuthRepository,
} from "./repositories/admin-auth.repository";

export {
  adminAuthService,
  AdminAuthService,
} from "./services/admin-auth.service";

export {
  adminNotificationService,
  AdminNotificationService,
} from "./notifications/admin-notification.service";

export type {
  AdminAccount,
  AdminSession,
  AuthenticatedAdmin,
  CreateAdminSessionInput,
  CreateAdminSessionResult,
  VerifiedAdminIdentity,
  AdminNotification,
  AdminNotificationListInput,
  CreateAdminNotificationInput,
} from "./types/admin-auth.types";