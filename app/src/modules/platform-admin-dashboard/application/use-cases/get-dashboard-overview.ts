import type { DashboardOverviewDTO } from "../dto/dashboard-overview.dto";
import type { DashboardRepository } from "../ports/dashboard.repository";

export function getDashboardOverview(
  repository: DashboardRepository,
): Promise<DashboardOverviewDTO> {
  return repository.getOverview();
}