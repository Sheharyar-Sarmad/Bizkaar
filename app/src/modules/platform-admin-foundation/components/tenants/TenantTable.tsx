"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";

import {
  ArrowDown,
  ArrowUp,
  Building2,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  Search,
  Shapes,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { Tenant } from "../../domain/platform-admin.types";

import {
  useTenantCategoryNames,
  useTenants,
} from "../../hooks/use-tenants";

import CustomSelect from "@/components/ui/custom-select";

import TenantDetails, {
  formatDate,
} from "./TenantDetails";

gsap.registerPlugin(useGSAP);

const CARD =
  "rounded-2xl border bg-card shadow-[0_1px_2px_rgb(15_23_42/0.04),0_8px_24px_-16px_rgb(15_23_42/0.12)]";

const ICON_BUTTON =
  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg border bg-card text-muted-foreground transition hover:bg-accent hover:text-accent-foreground active:scale-95 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40";

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={ICON_BUTTON}
    >
      {children}
    </button>
  );
}

function Metric({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value?: number;
  note: string;
  icon: LucideIcon;
}) {
  const ref = useRef<HTMLParagraphElement>(null);

  useGSAP(
    () => {
      const el = ref.current;

      if (!el || value === undefined) return;

      el.textContent = value.toLocaleString();

      gsap
        .matchMedia()
        .add("(prefers-reduced-motion: no-preference)", () => {
          const count = {
            n: 0,
          };

          gsap.to(count, {
            n: value,
            duration: 0.8,
            ease: "power2.out",
            onUpdate: () => {
              el.textContent = Math.round(
                count.n,
              ).toLocaleString();
            },
          });
        });
    },
    {
      dependencies: [value],
      revertOnUpdate: true,
    },
  );

  return (
    <div
      data-enter
      className={`${CARD} p-5`}
    >
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        {label}

        <span className="grid size-9 place-items-center rounded-xl bg-accent text-primary">
          <Icon
            aria-hidden
            className="size-[18px]"
          />
        </span>
      </div>

      <p
        ref={ref}
        className="mt-2 font-heading text-3xl font-semibold tabular-nums"
      >
        —
      </p>

      <p className="mt-1 text-xs text-muted-foreground">
        {note}
      </p>
    </div>
  );
}

export default function TenantTable() {
  const root = useRef<HTMLDivElement>(null);

  const [input, setInput] = useState("");

  const [query, setQuery] = useState({
    page: 1,
    limit: 10,
    search: "",
    sortOrder: "desc" as "asc" | "desc",
  });

  const [selected, setSelected] =
    useState<Tenant | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery((q) =>
        q.search === input.trim()
          ? q
          : {
              ...q,
              search: input.trim(),
              page: 1,
            },
      );
    }, 300);

    return () => clearTimeout(timer);
  }, [input]);

  const table = useTenants(query);

  const latest = useTenants({
    page: 1,
    limit: 100,
    search: "",
    sortOrder: "desc",
  });

  const categories = useTenantCategoryNames();

  useGSAP(
    () => {
      gsap
        .matchMedia()
        .add("(prefers-reduced-motion: no-preference)", () => {
          gsap.from("[data-enter]", {
            y: 14,
            autoAlpha: 0,
            duration: 0.45,
            stagger: 0.07,
            ease: "power2.out",
          });
        });
    },
    { scope: root },
  );

  const sample = latest.data?.items ?? [];

  const total = latest.data?.totalItems;

  const scope =
    total !== undefined && total > sample.length
      ? `Latest ${sample.length} of ${total} tenants`
      : "All tenants";

  const cutoff = Date.now() - 30 * 86_400_000;

  const nameOf = (id: string) =>
    categories.data?.get(id);

  const tally = (key: (t: Tenant) => string) => {
    const counts = new Map<string, number>();

    for (const t of sample) {
      counts.set(
        key(t),
        (counts.get(key(t)) ?? 0) + 1,
      );
    }

    return [...counts].map(([name, tenants]) => ({
      name,
      tenants,
    }));
  };

  // The sample is newest first, so reverse it for a left-to-right timeline.
  const byMonth = tally((t) =>
    new Date(t.created_at).toLocaleDateString("en", {
      month: "short",
      year: "2-digit",
    }),
  ).reverse();

  const byCategory = tally(
    (t) =>
      nameOf(t.business_category_id) ?? "Unavailable",
  )
    .sort((a, b) => b.tenants - a.tenants)
    .slice(0, 6);

  const rows = table.data?.items ?? [];

  const pages = Math.max(
    1,
    Math.ceil((table.data?.totalItems ?? 0) / query.limit),
  );

  return (
    <div ref={root} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Metric
          label="Total tenants"
          value={total}
          note="Across the platform"
          icon={Building2}
        />

        <Metric
          label="New in 30 days"
          value={
            latest.data &&
            sample.filter(
              (t) =>
                new Date(t.created_at).getTime() >= cutoff,
            ).length
          }
          note={scope}
          icon={CalendarPlus}
        />

        <Metric
          label="Categories in use"
          value={
            latest.data &&
            new Set(
              sample.map((t) => t.business_category_id),
            ).size
          }
          note={scope}
          icon={Shapes}
        />
      </div>

      {sample.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-2">
          <figure
            data-enter
            className={`${CARD} min-w-0 p-5`}
          >
            <figcaption className="mb-4 text-sm font-semibold">
              New tenants by month{" "}
              <span className="font-normal text-muted-foreground">
                ({scope.toLowerCase()})
              </span>
            </figcaption>

            <ResponsiveContainer
              width="100%"
              height={220}
            >
              <AreaChart
                data={byMonth}
                accessibilityLayer
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border)"
                />

                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />

                <YAxis
                  allowDecimals={false}
                  width={28}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />

                <Tooltip />

                <Area
                  dataKey="tenants"
                  type="monotone"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  fill="var(--chart-1)"
                  fillOpacity={0.12}
                  dot
                />
              </AreaChart>
            </ResponsiveContainer>
          </figure>

          <figure
            data-enter
            className={`${CARD} min-w-0 p-5`}
          >
            <figcaption className="mb-4 text-sm font-semibold">
              Top categories{" "}
              <span className="font-normal text-muted-foreground">
                ({scope.toLowerCase()})
              </span>
            </figcaption>

            <ResponsiveContainer
              width="100%"
              height={220}
            >
              <BarChart
                data={byCategory}
                layout="vertical"
                accessibilityLayer
              >
                <XAxis
                  type="number"
                  hide
                />

                <YAxis
                  type="category"
                  dataKey="name"
                  width={110}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                />

                <Tooltip
                  cursor={{
                    fill: "var(--muted)",
                  }}
                />

                <Bar
                  dataKey="tenants"
                  fill="var(--chart-2)"
                  radius={6}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </figure>
        </div>
      )}

      <section
        data-enter
        aria-busy={table.isFetching}
        className={`${CARD} overflow-hidden`}
      >
        <div className="flex gap-2 border-b p-4">
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border px-3 focus-within:ring-2 focus-within:ring-ring sm:max-w-sm">
            <Search
              aria-hidden
              className="size-4 text-muted-foreground"
            />

            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Search tenants"
              placeholder="Search name, legal name or slug"
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>

          {input && (
            <IconButton
              label="Clear search"
              onClick={() => setInput("")}
            >
              <X className="size-4" />
            </IconButton>
          )}

          <span className="ml-auto" />

          <IconButton
            label={
              query.sortOrder === "desc"
                ? "Show oldest first"
                : "Show newest first"
            }
            onClick={() =>
              setQuery((q) => ({
                ...q,
                page: 1,
                sortOrder:
                  q.sortOrder === "desc" ? "asc" : "desc",
              }))
            }
          >
            {query.sortOrder === "desc" ? (
              <ArrowDown className="size-4" />
            ) : (
              <ArrowUp className="size-4" />
            )}
          </IconButton>

          <IconButton
            label="Refresh tenants"
            onClick={() => {
              table.refetch();
              latest.refetch();
              categories.refetch();
            }}
          >
            <RefreshCw
              className={`size-4 ${
                table.isFetching
                  ? "animate-spin motion-reduce:animate-none"
                  : ""
              }`}
            />
          </IconButton>
        </div>

        {table.isPending ? (
          <div
            role="status"
            aria-label="Loading tenants"
            className="space-y-3 p-4"
          >
            {Array.from({ length: 5 }, (_, i) => (
              <div
                key={i}
                className="h-12 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : table.isError ? (
          <div
            role="alert"
            className="p-10 text-center text-sm"
          >
            <p className="font-medium">
              Tenants couldn’t be loaded
            </p>

            <p className="mt-1 text-muted-foreground">
              {table.error.message}
            </p>

            <button
              type="button"
              onClick={() => table.refetch()}
              className="mt-4 cursor-pointer rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground"
            >
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-sm">
            <Building2
              aria-hidden
              className="mx-auto mb-3 size-8 text-muted-foreground"
            />

            <p className="font-medium">
              {query.search
                ? "No tenants match your search"
                : "No tenants yet"}
            </p>

            <p className="mt-1 text-muted-foreground">
              {query.search
                ? "Try a shorter name or the slug."
                : "New tenants will appear here."}
            </p>
          </div>
        ) : (
          <table className="w-full table-fixed text-left text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">
                  Tenant
                </th>

                <th className="hidden px-4 py-3 font-medium md:table-cell">
                  Category
                </th>

                <th className="hidden px-4 py-3 font-medium lg:table-cell">
                  Created
                </th>

                <th className="w-16 px-4 py-3">
                  <span className="sr-only">
                    Actions
                  </span>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {rows.map((t) => (
                <tr
                  key={t.id}
                  className="transition-colors hover:bg-accent/40"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent font-semibold text-primary"
                      >
                        {t.name.charAt(0).toUpperCase()}
                      </span>

                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {t.name}
                        </p>

                        <p className="truncate text-xs text-muted-foreground">
                          {t.slug}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="hidden truncate px-4 py-3 md:table-cell">
                    {nameOf(t.business_category_id) ??
                      "Unavailable"}
                  </td>

                  <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                    {formatDate(t.created_at)}
                  </td>

                  <td className="px-4 py-3">
                    <IconButton
                      label={`View ${t.name}`}
                      onClick={() => setSelected(t)}
                    >
                      <Eye className="size-4" />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>Rows</span>

          <CustomSelect
  aria-label="Rows per page"
  value={String(query.limit)}
  onValueChange={(value) => {
    const limit = Number(value);

    if (![10, 25, 50].includes(limit)) return;

    setQuery((q) => ({
      ...q,
      page: 1,
      limit,
    }));
  }}
  options={[10, 25, 50].map((n) => ({
    value: String(n),
    label: String(n),
  }))}
  searchable={false}
  size="sm"
  side="top"
/>
          </div>

          <div className="flex items-center gap-3">
            <span>
              Page {query.page} of {pages}
            </span>

            <IconButton
              label="Previous page"
              disabled={query.page <= 1}
              onClick={() =>
                setQuery((q) => ({
                  ...q,
                  page: q.page - 1,
                }))
              }
            >
              <ChevronLeft className="size-4" />
            </IconButton>

            <IconButton
              label="Next page"
              disabled={
                query.page >= pages ||
                table.isPlaceholderData
              }
              onClick={() =>
                setQuery((q) => ({
                  ...q,
                  page: q.page + 1,
                }))
              }
            >
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        </div>
      </section>

      <TenantDetails
        tenant={selected}
        categoryName={
          selected
            ? nameOf(selected.business_category_id)
            : undefined
        }
        onClose={() => setSelected(null)}
      />
    </div>
  );
}