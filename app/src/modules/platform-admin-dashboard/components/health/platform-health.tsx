import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from "lucide-react";

import type { DashboardHealthDTO, PlatformServiceStatus } from "../../application/dto/dashboard-health.dto";

const STATUS = {
  operational: { label: "Operational", Icon: CheckCircle2, color: "text-emerald-700 dark:text-emerald-400" },
  degraded: { label: "Degraded", Icon: AlertTriangle, color: "text-amber-700 dark:text-amber-400" },
  outage: { label: "Outage", Icon: XCircle, color: "text-destructive" },
  unknown: { label: "Unknown", Icon: HelpCircle, color: "text-muted-foreground" },
};

function Status({ value }: { value: PlatformServiceStatus }) {
  const { label, Icon, color } = STATUS[value] ?? STATUS.unknown;
  return <span className={`flex shrink-0 items-center gap-1 text-sm ${color}`}><Icon aria-hidden className="size-4" />{label}</span>;
}

const percent = (value: number | null) => (value === null ? "Not reported" : `${value}%`);

export function PlatformHealth({ data, isLoading, error }: { data: DashboardHealthDTO | null; isLoading: boolean; error: string | null }) {
  return (
    <section aria-label="Platform health" aria-busy={isLoading} className="dash-lift flex h-[26rem] min-w-0 flex-col rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <div className="flex h-6 justify-between gap-2">
        <h2 className="font-semibold">Platform health</h2>
        {data && <Status value={error ? "unknown" : data.overallStatus} />}
      </div>
      <p role="status" className="h-5 truncate text-xs text-muted-foreground">
        {error ? `${error}${data ? " Showing the last result." : ""}` : isLoading ? "Checking" : ""}
      </p>
      {!data ? (
        <div className={`grid flex-1 place-items-center rounded text-sm text-muted-foreground ${isLoading ? "bg-muted motion-safe:animate-pulse" : ""}`}>
          {isLoading ? "" : "Health status unknown."}
        </div>
      ) : (
        <>
          <ul tabIndex={0} aria-label="Services" className="min-h-0 flex-1 divide-y divide-border overflow-y-auto focus-visible:outline focus-visible:outline-ring">
            {data.services.length === 0 && <li className="py-3 text-sm text-muted-foreground">No services are being checked.</li>}
            {data.services.map((service) => (
              <li key={service.name} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{service.name}</p>
                  <p className="text-xs text-muted-foreground">Checked {new Date(service.checkedAt).toLocaleString("en-PK")}</p>
                </div>
                <span className="flex items-center gap-2">
                  {service.status === "operational" && <span aria-hidden className="size-2 rounded-full bg-emerald-500 motion-safe:animate-pulse" />}
                  <Status value={service.status} />
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div><dt className="text-muted-foreground">Uptime</dt><dd>{percent(data.metrics.uptimePercentage)}</dd></div>
            <div><dt className="text-muted-foreground">Error rate</dt><dd>{percent(data.metrics.errorRate)}</dd></div>
          </dl>
        </>
      )}
    </section>
  );
}