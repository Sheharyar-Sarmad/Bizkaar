import type {
  DashboardHealthDTO,
} from "../dto/dashboard-health.dto";

export interface DashboardHealthProvider {
  getHealth(): Promise<DashboardHealthDTO>;
}