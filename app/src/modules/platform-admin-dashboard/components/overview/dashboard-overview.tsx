"use client";

import { useState } from "react";
import Link from "next/link";
import { Banknote, Building2, CreditCard, Plus, RefreshCw, UserCheck } from "lucide-react";

import { DASHBOARD_ANALYTICS_PERIODS, DEFAULT_DASHBOARD_PERIOD } from "../../domain/constants/dashboard.constants";
import type { DashboardPeriod } from "../../domain/types/dashboard.types";
import { useDashboardAnalytics } from "../../hooks/use-dashboard-analytics";
import { useDashboardHealth } from "../../hooks/use-dashboard-health";
import { useDashboardOverview } from "../../hooks/use-dashboard-overview";
import { RecentActivity } from "../activity/recent-activity";
import { RevenueChart } from "../analytics/revenue-chart";
import { SubscriptionDistribution } from "../analytics/subscription-distribution";
import { TenantGrowthChart } from "../analytics/tenant-growth-chart";
import { PlatformHealth } from "../health/platform-health";
import { DashboardKpiCard } from "./dashboard-kpi-card";

const PERIOD_LABELS: Record<DashboardPeriod, string> = {
  "7d": "Last 7 days", "30d": "Last 30 days", "90d": "Last 90 days", "12m": "Last 12 months",
};
const SHAPE_ERROR = "Unexpected response from the server.";

// Only transform, opacity and clip-path move, so nothing shifts the layout.
const MOTION = `
@media (prefers-reduced-motion: no-preference) {
  .dash-rise { animation: dash-rise .5s cubic-bezier(.2,.7,.2,1) both; }
  .dash-pop { animation: dash-pop .6s cubic-bezier(.2,.9,.3,1.2) both; }
  .dash-grow { transform-origin: bottom; animation: dash-grow .6s ease-out both; }
  .dash-reveal { animation: dash-reveal 1s ease-out both; }
  .dash-lift { transition: transform .2s, border-color .2s; }
  .dash-lift:hover { transform: translateY(-3px); border-color: var(--color-primary); }
}
@keyframes dash-rise { from { opacity: 0; transform: translateY(12px); } }
@keyframes dash-pop { from { opacity: 0; transform: scale(.85); } }
@keyframes dash-grow { from { transform: scaleY(0); } }
@keyframes dash-reveal { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
`;

export function DashboardOverview() {
  const [period, setPeriod] = useState<DashboardPeriod>(DEFAULT_DASHBOARD_PERIOD);
  const [refreshKey, setRefreshKey] = useState(0);
  const overview = useDashboardOverview();
  const analytics = useDashboardAnalytics({ period });
  const health = useDashboardHealth();

  // The request hook casts JSON without checking it, so guard the shape here.
  const totals = overview.data?.tenants ? overview.data : null;
  const series = analytics.data?.revenueTrend ? analytics.data : null;
  const healthData = health.data?.services ? health.data : null;
  const overviewError = overview.error ?? (overview.data && !totals ? SHAPE_ERROR : null);
  const analyticsError = analytics.error ?? (analytics.data && !series ? SHAPE_ERROR : null);
  const healthError = health.error ?? (health.data && !healthData ? SHAPE_ERROR : null);

  const kpi = { isLoading: overview.isLoading, error: overviewError };
  const chart = { isLoading: analytics.isLoading, error: analyticsError };
  const count = (value?: number) => value?.toLocaleString("en-PK") ?? "0";
  const money = (value: number) =>
    new Intl.NumberFormat("en-PK", { style: "currency", currency: totals?.revenue.currency ?? "PKR", maximumFractionDigits: 0 }).format(value);
  const current = totals?.revenue.thisMonth ?? null;
  const previous = totals?.revenue.lastMonth ?? null;
  const change = current !== null && previous ? ((current - previous) / Math.abs(previous)) * 100 : null;

  const refresh = () => {
    overview.refetch();
    analytics.refetch();
    health.refetch();
    setRefreshKey((k) => k + 1);
  };
  const button = "flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-4 p-4 md:p-6">
      <style>{MOTION}</style>
      <header className="dash-rise flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Tenants, subscriptions and service health across Bizkaar.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Chart period" className="flex rounded-full border border-border bg-card p-1">
            {DASHBOARD_ANALYTICS_PERIODS.map((p) => (
              <button key={p} type="button" aria-pressed={p === period} aria-label={PERIOD_LABELS[p]} onClick={() => setPeriod(p)}
                className={`h-8 rounded-full px-3 text-xs font-medium transition-colors ${p === period ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                {p}
              </button>
            ))}
          </div>
          <button type="button" onClick={refresh} className={`${button} border border-border bg-card hover:bg-muted`}>
            <RefreshCw aria-hidden className={`size-4 ${overview.isLoading ? "motion-safe:animate-spin" : ""}`} />Refresh
          </button>
          <Link href="/admin/dashboard/tenants" className={`${button} bg-primary text-primary-foreground hover:opacity-90`}>
            <Plus aria-hidden className="size-4" />Add tenant
          </Link>
        </div>
      </header>

      <section aria-label="Key metrics" className="dash-rise grid gap-4 sm:grid-cols-2 xl:grid-cols-4" style={{ animationDelay: "80ms" }}>
        <DashboardKpiCard {...kpi} tone="hero" title="Total tenants" icon={Building2} value={totals?.tenants.total ?? null} note={`${count(totals?.tenants.newThisMonth)} new this month`} />
        <DashboardKpiCard {...kpi} tone="emerald" title="Active tenants" icon={UserCheck} value={totals?.tenants.active ?? null} note={`${count(totals?.tenants.suspended)} suspended`} />
        <DashboardKpiCard {...kpi} tone="violet" title="Active subscriptions" icon={CreditCard} value={totals?.subscriptions.active ?? null} note={`${count(totals?.subscriptions.expired)} expired`} />
        <DashboardKpiCard {...kpi} tone="amber" title="Revenue this month" icon={Banknote} value={current} format={money}
          note={change === null ? undefined : `${change >= 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(1)}% from last month`} />
      </section>

      <div className="dash-rise grid gap-4 xl:grid-cols-3" style={{ animationDelay: "160ms" }}>
        <div className="min-w-0 xl:col-span-2">
          <TenantGrowthChart {...chart} data={series?.tenantGrowth ?? null} />
        </div>
        <SubscriptionDistribution {...chart} data={series?.subscriptionDistribution ?? null} status={totals?.subscriptions ?? null} />
      </div>

      <div className="dash-rise grid gap-4 lg:grid-cols-2 xl:grid-cols-3" style={{ animationDelay: "240ms" }}>
        <RecentActivity refreshKey={refreshKey} />
        <RevenueChart {...chart} className="h-[26rem]" data={series?.revenueTrend ?? null} currency={totals?.revenue.currency ?? null} />
        <PlatformHealth data={healthData} isLoading={health.isLoading} error={healthError} />
      </div>
    </div>
  );
}