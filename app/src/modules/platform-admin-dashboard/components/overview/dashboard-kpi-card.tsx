"use client";

import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";

export type KpiTone = "hero" | "emerald" | "violet" | "amber";

const TONES: Record<KpiTone, { card: string; chip: string; muted: string }> = {
  hero: { card: "border-primary bg-primary text-primary-foreground", chip: "bg-primary-foreground/15", muted: "text-primary-foreground/80" },
  emerald: { card: "border-border bg-card text-card-foreground", chip: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", muted: "text-muted-foreground" },
  violet: { card: "border-border bg-card text-card-foreground", chip: "bg-violet-500/15 text-violet-600 dark:text-violet-400", muted: "text-muted-foreground" },
  amber: { card: "border-border bg-card text-card-foreground", chip: "bg-amber-500/15 text-amber-600 dark:text-amber-400", muted: "text-muted-foreground" },
};

/** Counts from 0 to the target once it arrives. Skipped for reduced motion. */
function useCountUp(target: number | null) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (target === null) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let start: number | undefined;
    const step = (now: number) => {
      start ??= now;
      const t = still ? 1 : Math.min(1, (now - start) / 700);
      setShown(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

export interface DashboardKpiCardProps {
  title: string;
  value: number | null;
  icon: LucideIcon;
  tone: KpiTone;
  format?: (value: number) => string;
  isLoading?: boolean;
  error?: string | null;
  note?: string;
}

export function DashboardKpiCard({ title, value, icon: Icon, tone, format = (v) => v.toLocaleString("en-PK"), isLoading, error, note }: DashboardKpiCardProps) {
  const shown = useCountUp(value);
  const style = TONES[tone];
  const busy = isLoading && value === null;

  return (
    <article aria-label={title} aria-busy={isLoading} className={`dash-lift h-36 min-w-0 rounded-2xl border p-5 ${style.card}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="truncate text-sm font-medium">{title}</h3>
        <span className={`grid size-9 shrink-0 place-items-center rounded-full ${style.chip}`}>
          <Icon aria-hidden className="size-4" />
        </span>
      </div>
      <p className="mt-1 h-10 truncate text-3xl font-semibold tabular-nums leading-10">
        {busy ? <span className="inline-block h-8 w-20 rounded bg-current opacity-10 motion-safe:animate-pulse" /> : value === null ? "—" : (
          <><span aria-hidden>{format(shown)}</span><span className="sr-only">{format(value)}</span></>
        )}
      </p>
      <p title={error ?? note} className={`mt-1 h-4 truncate text-xs ${style.muted}`}>
        {busy ? "Loading" : error ?? (value === null ? "No data source yet" : note)}
      </p>
    </article>
  );
}