import "server-only";

// ============================================
// Infrastructure - Service
// ============================================

export {
  createPlatformAdminDashboardService,
} from "./infrastructure/services/dashboard.service";

export type {
  PlatformAdminDashboardDependencies,
  PlatformAdminDashboardService,
} from "./infrastructure/services/dashboard.service";

// ============================================
// Infrastructure - Health Provider
// ============================================

export {
  DashboardHealthProviderImpl,
} from "./infrastructure/providers/dashboard-health.provider";

export type {
  PlatformHealthProbe,
  DashboardHealthProviderDependencies,
} from "./infrastructure/providers/dashboard-health.provider";

// ============================================
// Dashboard Factory
// ============================================

export {
  createDashboardFactory,
  platformAdminDashboardService,
} from "./dashboard.factory";

export type {
  DashboardFactoryDependencies,
  PlatformAdminDashboardInstance,
} from "./dashboard.factory";

export type {
  DashboardReadModel,
} from "./infrastructure/repositories/dashboard.repository";