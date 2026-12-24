import { createPlatformAdminDashboardService } from "./infrastructure/services/dashboard.service";
import { DashboardRepositoryImpl } from "./infrastructure/repositories/dashboard.repository";
import type { DashboardReadModel } from "./infrastructure/repositories/dashboard.repository";
import { createPostgresDashboardReadModel, type Query } from "./infrastructure/repositories/dashboard.read-model";
import { DashboardHealthProviderImpl } from "./infrastructure/providers/dashboard-health.provider";
import type { DashboardHealthProvider } from "./application/ports/dashboard-health.provider";
import { databaseConnection } from "@/infrastructure/connections";

// CHANGE THIS to match your own database export.

const query: Query = (text, values) => databaseConnection.getPool().query(text, values);

export interface DashboardFactoryDependencies {
  readModel: DashboardReadModel;
  healthProvider: DashboardHealthProvider;
}

export function createDashboardFactory(dependencies: DashboardFactoryDependencies) {
  return createPlatformAdminDashboardService({
    repository: new DashboardRepositoryImpl(dependencies.readModel),
    healthProvider: dependencies.healthProvider,
  });
}

export type PlatformAdminDashboardInstance = ReturnType<typeof createDashboardFactory>;

export const platformAdminDashboardService = createDashboardFactory({
  readModel: createPostgresDashboardReadModel(query),
  healthProvider: new DashboardHealthProviderImpl({
    probes: [
      {
        name: "Database",
        check: () => query("SELECT 1").then(() => "operational" as const, () => "outage" as const),
      },
    ],
  }),
});