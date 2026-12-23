"use client";

import { useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

import {
  ChevronLeft,
  ChevronRight,
  Package,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { SubscriptionPlan } from "../../domain/platform-admin.types";

import {
  usePlans,
  type PlanListQuery,
} from "../../hooks/use-subscription-plans";

import CustomSelect from "@/components/ui/custom-select";

import SubscriptionPlanDeleteDialog from "./SubscriptionPlanDeleteDialog";
import SubscriptionPlanDialog from "./SubscriptionPlanDialog";
import SubscriptionPlanStatusBadge from "./SubscriptionPlanStatusBadge";

gsap.registerPlugin(useGSAP);

const START: PlanListQuery = {
  page: 1,
  limit: 10,
  search: "",
  sortBy: "created_at",
  sortOrder: "desc",
  status: "",
  visibility: "",
};

const CONTROL =
  "h-9 cursor-pointer rounded-lg border bg-card px-3 text-sm";

const ICON =
  "grid size-9 cursor-pointer place-items-center rounded-lg border bg-card text-muted-foreground hover:bg-accent active:scale-95 disabled:cursor-not-allowed disabled:opacity-40";

const interval = (p: SubscriptionPlan) =>
  p.billing_interval === "ONE_TIME"
    ? "One time"
    : `Every ${p.billing_interval_count} ${
        p.billing_interval === "MONTHLY"
          ? "month(s)"
          : "year(s)"
      }`;

export default function SubscriptionPlanTable() {
  const root = useRef<HTMLDivElement>(null);

  const [input, setInput] = useState("");

  const [query, setQuery] = useState(START);

  const [editing, setEditing] =
    useState<SubscriptionPlan | "new" | null>(null);

  const [deleting, setDeleting] =
    useState<SubscriptionPlan | null>(null);

  const table = usePlans(query);

  const all = usePlans({
    ...START,
    limit: 100,
  });

  const set = (patch: Partial<PlanListQuery>) =>
    setQuery((q) => ({
      ...q,
      page: 1,
      ...patch,
    }));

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

  const rows = table.data?.items ?? [];

  const pages = Math.max(
    1,
    Math.ceil((table.data?.totalItems ?? 0) / query.limit),
  );

  useEffect(() => {
    if (table.data && query.page > pages) {
      setQuery((q) => ({
        ...q,
        page: pages,
      }));
    }
  }, [table.data, query.page, pages]);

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
          });
        });
    },
    { scope: root },
  );

  const items = all.data?.items ?? [];

  // Prices are only comparable within one currency and billing cycle.
  const groups = new Map<
    string,
    { name: string; price: number }[]
  >();

  for (const p of items) {
    const key = `${p.currency}, ${interval(p).toLowerCase()}`;

    groups.set(key, [
      ...(groups.get(key) ?? []),
      {
        name: p.name,
        price: Number(p.price),
      },
    ]);
  }

  const chart = [...groups].sort(
    (a, b) => b[1].length - a[1].length,
  )[0];

  return (
    <div ref={root} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total plans", all.data?.totalItems],
          [
            "Active",
            all.data &&
              items.filter((p) => p.is_active).length,
          ],
          [
            "Public",
            all.data &&
              items.filter((p) => p.is_public).length,
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            data-enter
            className="rounded-2xl border bg-card p-5 shadow-sm"
          >
            <p className="flex justify-between text-sm text-muted-foreground">
              {label}

              <Package
                aria-hidden
                className="size-5 text-primary"
              />
            </p>

            <p className="mt-2 font-heading text-3xl font-semibold">
              {value ?? "—"}
            </p>
          </div>
        ))}
      </div>

      {chart && (
        <figure className="rounded-2xl border bg-card p-5 shadow-sm">
          <figcaption className="mb-3 text-sm font-semibold">
            Price comparison ({chart[0]})
          </figcaption>

          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chart[1]} accessibilityLayer>
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                fontSize={12}
              />

              <YAxis
                width={56}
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
                dataKey="price"
                fill="var(--chart-1)"
                radius={[8, 8, 0, 0]}
                maxBarSize={48}
              />
            </BarChart>
          </ResponsiveContainer>
        </figure>
      )}

      <section
        data-enter
        aria-busy={table.isFetching}
        className="overflow-hidden rounded-2xl border bg-card shadow-sm"
      >
        <div className="flex flex-wrap gap-2 border-b p-4">
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Search plans"
            placeholder="Search name or slug"
            className="h-9 min-w-48 flex-1 rounded-lg border px-3 text-sm"
          />

          <CustomSelect
            aria-label="Filter by status"
            value={query.status}
            onValueChange={(value) =>
              set({
                status: value as PlanListQuery["status"],
              })
            }
            options={[
              {
                value: "",
                label: "All statuses",
              },
              {
                value: "active",
                label: "Active",
              },
              {
                value: "inactive",
                label: "Inactive",
              },
            ]}
            searchable={false}
            size="md"
          />

          <CustomSelect
            aria-label="Filter by visibility"
            value={query.visibility}
            onValueChange={(value) =>
              set({
                visibility:
                  value as PlanListQuery["visibility"],
              })
            }
            options={[
              {
                value: "",
                label: "All visibility",
              },
              {
                value: "public",
                label: "Public",
              },
              {
                value: "private",
                label: "Private",
              },
            ]}
            searchable={false}
            size="md"
          />

          <CustomSelect
            aria-label="Sort plans"
            value={`${query.sortBy}:${query.sortOrder}`}
            onValueChange={(value) => {
              const [sortBy, sortOrder] = value.split(":") as [
                PlanListQuery["sortBy"],
                PlanListQuery["sortOrder"],
              ];

              set({
                sortBy,
                sortOrder,
              });
            }}
            options={[
              {
                value: "created_at:desc",
                label: "Newest",
              },
              {
                value: "name:asc",
                label: "Name A to Z",
              },
              {
                value: "price:asc",
                label: "Price low to high",
              },
              {
                value: "price:desc",
                label: "Price high to low",
              },
            ]}
            searchable={false}
            size="md"
          />

          <button
            type="button"
            onClick={() => setEditing("new")}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-brand-hover"
          >
            <Plus aria-hidden className="size-4" />
            New plan
          </button>
        </div>

        {table.isPending ? (
          <div
            role="status"
            aria-label="Loading plans"
            className="m-4 h-48 animate-pulse rounded-xl bg-muted"
          />
        ) : table.isError ? (
          <div
            role="alert"
            className="p-10 text-center text-sm"
          >
            <p>{table.error.message}</p>

            <button
              type="button"
              onClick={() => table.refetch()}
              className={`${CONTROL} mt-4`}
            >
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <p className="p-12 text-center text-sm text-muted-foreground">
            No plans found.
          </p>
        ) : (
          <ul className="divide-y">
            {rows.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-accent/40"
              >
                <div className="min-w-40 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {p.name}
                  </p>

                  <p className="truncate text-xs text-muted-foreground">
                    {p.description ?? p.slug}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-semibold tabular-nums">
                    {p.currency}{" "}
                    {Number(p.price).toLocaleString("en", {
                      minimumFractionDigits: 2,
                    })}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {interval(p)}
                  </p>
                </div>

                <SubscriptionPlanStatusBadge
                  isActive={p.is_active}
                  isPublic={p.is_public}
                />

                <div className="ml-auto flex gap-1.5">
                  <button
                    type="button"
                    aria-label={`Edit ${p.name}`}
                    title="Edit plan"
                    className={ICON}
                    onClick={() => setEditing(p)}
                  >
                    <Pencil className="size-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={`Delete ${p.name}`}
                    title="Delete plan"
                    className={ICON}
                    onClick={() => setDeleting(p)}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-end gap-3 border-t p-4 text-sm text-muted-foreground">
          Page {query.page} of {pages}

          <button
            type="button"
            aria-label="Previous page"
            title="Previous page"
            className={ICON}
            disabled={query.page <= 1}
            onClick={() =>
              set({
                page: query.page - 1,
              })
            }
          >
            <ChevronLeft className="size-4" />
          </button>

          <button
            type="button"
            aria-label="Next page"
            title="Next page"
            className={ICON}
            disabled={query.page >= pages}
            onClick={() =>
              set({
                page: query.page + 1,
              })
            }
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </section>

      {editing && (
        <SubscriptionPlanDialog
          plan={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <SubscriptionPlanDeleteDialog
          plan={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}