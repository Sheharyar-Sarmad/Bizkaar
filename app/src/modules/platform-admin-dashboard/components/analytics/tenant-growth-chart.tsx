"use client";

import { ChartPanel, TrendChart, type AnalyticsChartProps } from "./revenue-chart";

export function TenantGrowthChart({ data, isLoading, error }: AnalyticsChartProps<{ date: string; count: number }>) {
  return (
    <ChartPanel title="Tenant growth" isLoading={isLoading} error={error} hasData={data !== null} isEmpty={!data?.length}>
      {data?.length ? (
        <TrendChart title="Tenant growth" format={(v) => v.toLocaleString("en-PK")} points={data.map((d) => ({ date: d.date, value: d.count }))} />
      ) : null}
    </ChartPanel>
  );
}