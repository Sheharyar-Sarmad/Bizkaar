export type DashboardActivityType =
  | "TENANT_REGISTERED"
  | "TENANT_ACTIVATED"
  | "TENANT_SUSPENDED"
  | "SUBSCRIPTION_CREATED"
  | "SUBSCRIPTION_RENEWED"
  | "SUBSCRIPTION_CANCELLED"
  | "ADMIN_ACTION";

export interface DashboardActivityQueryDTO {
  limit?: number;
  cursor?: string;
}

export interface DashboardActivityDTO {
  items: Array<{
    id: string;
    type: DashboardActivityType;
    description: string;
    createdAt: Date;
  }>;

  nextCursor: string | null;
}