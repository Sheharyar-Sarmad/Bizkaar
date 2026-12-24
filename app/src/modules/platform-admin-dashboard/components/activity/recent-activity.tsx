"use client";

import { useState } from "react";
import { Ban, Building2, CheckCircle2, CreditCard, RefreshCw, ShieldCheck, XCircle, type LucideIcon } from "lucide-react";

import type { DashboardActivityDTO, DashboardActivityType } from "../../application/dto/dashboard-activity.dto";
import { DASHBOARD_ACTIVITY_LIMIT } from "../../domain/constants/dashboard.constants";
import { useDashboardActivity } from "../../hooks/use-dashboard-activity";

const EVENTS: Record<DashboardActivityType, [string, LucideIcon, string]> = {
  TENANT_REGISTERED: ["Tenant registered", Building2, "bg-primary/10 text-primary"],
  TENANT_ACTIVATED: ["Tenant activated", CheckCircle2, "bg-emerald-500/15 text-emerald-600"],
  TENANT_SUSPENDED: ["Tenant suspended", Ban, "bg-amber-500/15 text-amber-600"],
  SUBSCRIPTION_CREATED: ["Subscription created", CreditCard, "bg-violet-500/15 text-violet-600"],
  SUBSCRIPTION_RENEWED: ["Subscription renewed", RefreshCw, "bg-sky-500/15 text-sky-600"],
  SUBSCRIPTION_CANCELLED: ["Subscription cancelled", XCircle, "bg-rose-500/15 text-rose-600"],
  ADMIN_ACTION: ["Administrator action", ShieldCheck, "bg-muted text-foreground"],
};

const when = (value: Date | string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : date.toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
};

export function RecentActivity({ refreshKey = 0 }: { refreshKey?: number }) {
  const [cursor, setCursor] = useState<string | undefined>();
  return <ActivityPage key={refreshKey} cursor={cursor} onPage={setCursor} />;
}

function ActivityPage({ cursor, onPage }: { cursor?: string; onPage: (cursor?: string) => void }) {
  const { data, isLoading, error, refetch } = useDashboardActivity({ limit: DASHBOARD_ACTIVITY_LIMIT, cursor });
  const items: DashboardActivityDTO["items"] | null = data && Array.isArray(data.items) ? data.items : null;
  const button = "rounded-md border border-border px-3 py-1 text-xs hover:bg-muted disabled:opacity-40 focus-visible:outline focus-visible:outline-ring";

  return (
    <section aria-label="Recent activity" aria-busy={isLoading} className="dash-lift flex h-[26rem] min-w-0 flex-col rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <h2 className="font-semibold">Recent activity</h2>
      <p role="status" className="h-5 truncate text-xs text-muted-foreground">
        {error ?? (data && !items ? "Unexpected response from the server." : isLoading ? "Loading" : "")}
      </p>
      <div tabIndex={0} aria-label="Activity list" className="min-h-0 flex-1 overflow-y-auto focus-visible:outline focus-visible:outline-ring">
        {isLoading ? (
          Array.from({ length: 5 }, (_, i) => <div key={i} className="mb-2 h-14 rounded bg-muted motion-safe:animate-pulse" />)
        ) : !items?.length ? (
          <p className="grid h-full place-items-center text-sm text-muted-foreground">{items ? "No activity yet." : "Activity unavailable."}</p>
        ) : (
          <ol className="divide-y divide-border">
            {items.map((item) => {
              const [label, Icon, tint] = EVENTS[item.type] ?? ["Platform event", ShieldCheck, "bg-muted"];
              return (
                <li key={item.id} className="dash-rise flex h-16 items-center gap-3">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-full ${tint}`}><Icon aria-hidden className="size-4" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{label}</p>
                    <p className="truncate text-xs text-muted-foreground" title={item.description}>{item.description}</p>
                    <time className="block text-xs text-muted-foreground">{when(item.createdAt)}</time>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" className={button} disabled={!cursor} onClick={() => onPage(undefined)}>Newest</button>
        <button type="button" className={button} disabled={isLoading || !data?.nextCursor} onClick={() => onPage(data?.nextCursor ?? undefined)}>Older</button>
        {error && <button type="button" className={button} onClick={refetch}>Try again</button>}
      </div>
    </section>
  );
}