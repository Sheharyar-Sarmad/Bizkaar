import type {
  DashboardHealthDTO,
} from "../dto/dashboard-health.dto";

import type {
  DashboardHealthProvider,
} from "../ports/dashboard-health.provider";

export function getDashboardHealth(
  provider: DashboardHealthProvider,
): Promise<DashboardHealthDTO> {
  return provider.getHealth();
}