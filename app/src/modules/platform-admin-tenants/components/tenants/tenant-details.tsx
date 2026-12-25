"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiClientError } from "@/lib/api/api_base_interceptor";
import { useTenant } from "../../hooks/use-tenant";
import { formatDate } from "./tenant-columns";
import { TenantStatusBadge } from "./tenant-status-badge";

interface Props {
  tenantId: string | undefined;
  categoryName: (id: string) => string;
  onClose: () => void;
}

export function TenantDetails({ tenantId, categoryName, onClose }: Props) {
  const { data, error, isPending, refetch } = useTenant(tenantId);
  const when = (value: Date | null) => (value ? formatDate(value) : null);

  const rows = data && [
    ["Legal name", data.tenant.legal_name ?? "Not provided"],
    ["Slug", data.tenant.slug],
    ["Category", categoryName(data.tenant.business_category_id)],
    ["Timezone", data.tenant.timezone],
    ["Locale", data.tenant.locale],
    ["Account created", when(data.account.created_at)],
    ["Activated", when(data.account.activated_at)],
    ["Suspended", when(data.account.suspended_at)],
    ["Closed", when(data.account.closed_at)],
    ["Status reason", data.account.status_reason],
  ];

  return (
    <Sheet open={Boolean(tenantId)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent data-lenis-prevent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="min-h-24 border-b">
          <SheetTitle>{data?.tenant.name ?? "Tenant details"}</SheetTitle>
          <SheetDescription>Tenant profile</SheetDescription>
          {data && <TenantStatusBadge status={data.account.account_status} />}
        </SheetHeader>
        {error ? (
          <div role="alert" className="space-y-3 px-4">
            <p>{error instanceof ApiClientError && error.status === 404 ? "This tenant was not found." : error.message}</p>
            <Button variant="outline" onClick={() => refetch()}>Try again</Button>
          </div>
        ) : isPending ? (
          <div role="status" aria-label="Loading tenant" className="space-y-2 px-4">
            {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-10" />)}
          </div>
        ) : (
          <dl className="divide-y px-4">
            {rows?.map(([label, value]) => value && (
              <div key={label} className="flex min-h-12 items-center justify-between gap-4 py-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="min-w-0 text-right font-medium break-words">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </SheetContent>
    </Sheet>
  );
}