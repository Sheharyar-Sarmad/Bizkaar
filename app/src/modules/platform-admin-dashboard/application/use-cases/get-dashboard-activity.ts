import type {
  DashboardActivityDTO,
  DashboardActivityQueryDTO,
} from "../dto/dashboard-activity.dto";

import type { DashboardRepository } from "../ports/dashboard.repository";

export function getDashboardActivity(
  repository: DashboardRepository,
  query: DashboardActivityQueryDTO,
): Promise<DashboardActivityDTO> {
  return repository.getActivity(query);
}