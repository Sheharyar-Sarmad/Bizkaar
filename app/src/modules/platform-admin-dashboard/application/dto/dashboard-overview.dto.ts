export interface DashboardOverviewDTO {
  tenants: {
    total: number;
    active: number;
    suspended: number;
    newThisMonth: number;
  };

  users: {
    total: number | null;
  };

  subscriptions: {
    active: number;
    expired: number;
  };

  revenue: {
    thisMonth: number | null;
    lastMonth: number | null;
    currency: string;
  };
}