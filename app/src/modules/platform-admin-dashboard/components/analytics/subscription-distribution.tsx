"use client";

import { ChartPanel, type AnalyticsChartProps } from "./revenue-chart";

const COLORS = ["text-primary", "text-emerald-500", "text-violet-500", "text-amber-500", "text-sky-500", "text-rose-500"];

export function SubscriptionDistribution({ data, isLoading, error, status }: AnalyticsChartProps<{ plan: string; count: number }> & {
  status: { active: number; expired: number } | null;
}) {
  const total = data?.reduce((sum, item) => sum + item.count, 0) ?? 0;
  let used = 0;
  const slices = (data ?? []).map((item, i) => {
    const share = total ? (item.count / total) * 100 : 0;
    const slice = { ...item, share, start: used, color: COLORS[i % COLORS.length] };
    used += share;
    return slice;
  });

  return (
    <ChartPanel title="Plan mix" className="h-96" isLoading={isLoading} error={error} hasData={data !== null} isEmpty={total === 0} emptyText="No active subscriptions yet.">
      <div className="flex h-full flex-col items-center gap-3">
        <div className="dash-pop relative size-40 shrink-0">
          <svg aria-hidden viewBox="0 0 42 42" className="size-full -rotate-90">
            {slices.map((s) => (
              <circle key={s.plan} cx="21" cy="21" r="16" fill="none" stroke="currentColor" strokeWidth="6" pathLength="100"
                strokeDasharray={`${s.share} ${100 - s.share}`} strokeDashoffset={-s.start} className={s.color} />
            ))}
          </svg>
          <p className="absolute inset-0 grid place-content-center text-center">
            <strong className="text-2xl tabular-nums">{total.toLocaleString("en-PK")}</strong>
            <span className="text-xs text-muted-foreground">active</span>
          </p>
        </div>
        <ul tabIndex={0} aria-label="Plans" className="min-h-0 w-full flex-1 space-y-1 overflow-y-auto text-sm">
          {slices.map((s) => (
            <li key={s.plan} className="flex items-center gap-2">
              <span aria-hidden className={`size-2.5 rounded-full bg-current ${s.color}`} />
              <span className="min-w-0 flex-1 truncate">{s.plan}</span>
              <span className="tabular-nums">{s.count} ({s.share.toFixed(0)}%)</span>
            </li>
          ))}
        </ul>
        {status && <p className="text-xs text-muted-foreground">{status.expired} expired</p>}
      </div>
    </ChartPanel>
  );
}