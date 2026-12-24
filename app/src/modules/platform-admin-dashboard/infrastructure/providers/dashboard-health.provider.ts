import type {
  DashboardHealthDTO,
  PlatformServiceStatus,
} from "../../application/dto/dashboard-health.dto";

import type {
  DashboardHealthProvider,
} from "../../application/ports/dashboard-health.provider";

export interface PlatformHealthProbe {
  name: string;
  check(): Promise<PlatformServiceStatus>;
}

export interface DashboardHealthProviderDependencies {
  probes: PlatformHealthProbe[];
}

export class DashboardHealthProviderImpl
  implements DashboardHealthProvider
{
  constructor(
    private readonly dependencies: DashboardHealthProviderDependencies,
  ) {}

  async getHealth(): Promise<DashboardHealthDTO> {
    const services = await Promise.all(
      this.dependencies.probes.map(async (probe) => {
        try {
          return {
            name: probe.name,
            status: await probe.check(),
            checkedAt: new Date(),
          };
        } catch {
          return {
            name: probe.name,
            status: "unknown" as const,
            checkedAt: new Date(),
          };
        }
      }),
    );

    const statuses = services.map(({ status }) => status);

    let overallStatus: PlatformServiceStatus = "operational";

    if (statuses.includes("outage")) {
      overallStatus = "outage";
    } else if (statuses.includes("unknown")) {
      overallStatus = "unknown";
    } else if (statuses.includes("degraded")) {
      overallStatus = "degraded";
    }

    return {
      overallStatus,
      services,
      metrics: {
        uptimePercentage: null,
        errorRate: null,
      },
    };
  }
}