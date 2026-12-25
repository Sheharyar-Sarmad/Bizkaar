import type { ReactNode } from "react";
import type { TenantWithAccount } from "../../domain/types/tenant.types";
import { TenantStatusBadge } from "./tenant-status-badge";

export interface TenantColumn {
  key: string;
  header: string;
  className: string;
  sortBy?: "name" | "created_at";
  cell: (row: TenantWithAccount, categoryName: (id: string) => string) => ReactNode;
}

export const formatDate = (value: Date | string) =>
  new Intl.DateTimeFormat("en-PK", { dateStyle: "medium" }).format(new Date(value));

export const TENANT_COLUMNS: TenantColumn[] = [
  {
    key: "name", header: "Tenant", className: "w-[55%] md:w-[34%]", sortBy: "name",
    cell: ({ tenant }) => (
      <div className="min-w-0">
        <p className="truncate font-medium">{tenant.name}</p>
        <p className="truncate text-xs text-muted-foreground">{tenant.slug}</p>
      </div>
    ),
  },
  {
    key: "category", header: "Category", className: "hidden w-[24%] md:table-cell",
    cell: ({ tenant }, categoryName) => <p className="truncate">{categoryName(tenant.business_category_id)}</p>,
  },
  { key: "status", header: "Status", className: "w-32", cell: ({ account }) => <TenantStatusBadge status={account.account_status} /> },
  {
    key: "created", header: "Created", className: "hidden w-36 lg:table-cell", sortBy: "created_at",
    cell: ({ tenant }) => <span className="text-muted-foreground">{formatDate(tenant.created_at)}</span>,
  },
];