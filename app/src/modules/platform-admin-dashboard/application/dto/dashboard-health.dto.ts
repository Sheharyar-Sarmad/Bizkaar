export type PlatformServiceStatus =
  | "operational"
  | "degraded"
  | "outage"
  | "unknown";

export interface DashboardHealthDTO {
  overallStatus: PlatformServiceStatus;

  services: Array<{
    name: string;
    status: PlatformServiceStatus;
    checkedAt: Date;
  }>;

  metrics: {
    uptimePercentage: number | null;
    errorRate: number | null;
  };
}