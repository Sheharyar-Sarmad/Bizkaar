"use client";

import { useState, type ReactNode } from "react";

export interface AnalyticsChartProps<T> {
  data: T[] | null;
  isLoading: boolean;
  error: string | null;
}

export function ChartPanel({ title, isLoading, error, isEmpty, hasData, children, emptyText = "No data for this period.", className = "h-80" }: {
  title: string; isLoading: boolean; error: string | null; isEmpty: boolean; hasData: boolean; children: ReactNode; emptyText?: string; className?: string;
}) {
  return (
    <section aria-label={title} aria-busy={isLoading} className={`dash-lift flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 text-card-foreground ${className}`}>
      <h2 className="h-6 truncate font-semibold">{title}</h2>
      <p role="status" className="h-5 truncate text-xs text-muted-foreground">
        {error ?? (isLoading && hasData ? "Refreshing" : "")}
      </p>
      <div className="min-h-0 flex-1">
        {!hasData && isLoading ? (
          <div className="h-full rounded bg-muted motion-safe:animate-pulse" />
        ) : !hasData || isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-3">
            <div aria-hidden className="flex h-16 items-end gap-2">
              {[40, 70, 55, 90, 65].map((height, i) => (
                <span key={height} className="dash-grow w-4 rounded-full bg-primary/15" style={{ height: `${height}%`, animationDelay: `${i * 80}ms` }} />
              ))}
            </div>
            <p className="text-center text-sm text-muted-foreground">{hasData ? emptyText : "Data unavailable. Refresh to try again."}</p>
          </div>
        ) : children}
      </div>
    </section>
  );
}

const day = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });
};

export function TrendChart({ title, points, format }: {
  title: string; points: { date: string; value: number }[]; format: (value: number) => string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const last = points.length - 1;
  const max = Math.max(0, ...points.map((p) => p.value));
  const min = Math.min(0, ...points.map((p) => p.value));
  const x = (i: number) => (last ? (i / last) * 100 : 50);
  const y = (v: number) => 100 - ((v - min) / (max - min || 1)) * 100;
  const index = Math.min(active ?? last, last);
  const point = points[index];
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
  const move = (i: number) => setActive(Math.max(0, Math.min(last, i)));

  return (
    <div className="flex h-full flex-col text-xs">
      <p aria-live="polite" className="h-5 truncate tabular-nums">
        <span className="text-muted-foreground">{day(point.date)}: </span>
        <strong>{format(point.value)}</strong>
      </p>
      <p className="h-4 truncate text-muted-foreground">Scale {format(min)} to {format(max)}</p>
      <div
        role="group"
        tabIndex={0}
        aria-label={`${title}, ${points.length} points. Use left and right arrow keys to read values.`}
        className="relative my-2 min-h-0 flex-1 text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          move(Math.round(((e.clientX - box.left) / box.width) * last));
        }}
        onPointerLeave={() => setActive(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          move(index + (e.key === "ArrowLeft" ? -1 : 1));
        }}
      >
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="dash-reveal h-full w-full overflow-visible">
          {[0, 50, 100].map((g) => (
            <line key={g} x1="0" x2="100" y1={g} y2={g} stroke="currentColor" opacity="0.15" vectorEffect="non-scaling-stroke" />
          ))}
          <polygon points={`${x(0)},${y(0)} ${line} ${x(last)},${y(0)}`} fill="currentColor" opacity="0.1" />
          <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <line x1={x(index)} x2={x(index)} y1="0" y2="100" stroke="currentColor" opacity="0.4" vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" style={{ left: `${x(index)}%`, top: `${y(point.value)}%` }} />
      </div>
      <p className="flex h-4 justify-between text-muted-foreground">
        <span>{day(points[0].date)}</span><span>{day(points[last].date)}</span>
      </p>
    </div>
  );
}

export function RevenueChart({ data, currency, isLoading, error, className }: AnalyticsChartProps<{ date: string; amount: number }> & { currency: string | null; className?: string }) {
  // Without a currency from the overview API, show plain numbers rather than assume one.
  const format = (v: number) =>
    new Intl.NumberFormat("en-PK", currency ? { style: "currency", currency, maximumFractionDigits: 0 } : undefined).format(v);
  return (
    <ChartPanel title="Revenue" className={className} emptyText="Appears once payments are recorded." isLoading={isLoading} error={error} hasData={data !== null} isEmpty={!data?.length}>
      {data?.length ? <TrendChart title="Revenue" format={format} points={data.map((d) => ({ date: d.date, value: d.amount }))} /> : null}
    </ChartPanel>
  );
}