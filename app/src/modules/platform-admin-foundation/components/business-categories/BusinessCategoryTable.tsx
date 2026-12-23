"use client";

import { useEffect, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  Search,
  Shapes,
  Trash2,
  type LucideIcon,
} from "lucide-react";

import type { BusinessCategory } from "../../domain/platform-admin.types";
import {
  useCategories,
  type CategoryListQuery,
} from "../../hooks/use-business-categories";

import CustomSelect from "@/components/ui/custom-select";
import BusinessCategoryDeleteDialog from "./BusinessCategoryDeleteDialog";
import BusinessCategoryDialog, {
  type CategoryDialogState,
} from "./BusinessCategoryDialog";

gsap.registerPlugin(useGSAP);

const SORTS = [
  {
    label: "Newest",
    sortBy: "created_at",
    sortOrder: "desc",
  },
  {
    label: "Oldest",
    sortBy: "created_at",
    sortOrder: "asc",
  },
  {
    label: "Name A to Z",
    sortBy: "name",
    sortOrder: "asc",
  },
  {
    label: "Name Z to A",
    sortBy: "name",
    sortOrder: "desc",
  },
] as const;

function IconButton({
  label,
  icon: Icon,
  onClick,
  disabled,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-9 cursor-pointer place-items-center rounded-lg border bg-card text-muted-foreground transition hover:bg-accent hover:text-accent-foreground active:scale-95 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}

export default function BusinessCategoryTable() {
  const root = useRef<HTMLDivElement>(null);

  const [input, setInput] = useState("");

  const [query, setQuery] = useState<CategoryListQuery>({
    page: 1,
    limit: 10,
    search: "",
    sortBy: "created_at",
    sortOrder: "desc",
  });

  const [dialog, setDialog] = useState<CategoryDialogState | null>(null);

  const [deleting, setDeleting] =
    useState<BusinessCategory | null>(null);

  const table = useCategories(query);

  const summary = useCategories({
    page: 1,
    limit: 100,
    search: "",
    sortBy: "created_at",
    sortOrder: "desc",
  });

  const currentSort = SORTS.find(
    (sort) =>
      sort.sortBy === query.sortBy &&
      sort.sortOrder === query.sortOrder,
  );

  const sortValue = currentSort
    ? `${currentSort.sortBy}:${currentSort.sortOrder}`
    : "created_at:desc";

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

  // Step back if a delete empties the last page.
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
            ease: "power2.out",
          });
        });
    },
    { scope: root },
  );

  const items = summary.data?.items;
  const total = summary.data?.totalItems;

  const partial =
    total !== undefined &&
    items !== undefined &&
    total > items.length;

  const metrics = [
    {
      label: "Total categories",
      value: total,
    },
    {
      label: partial ? "Active (latest 100)" : "Active",
      value: items?.filter((c) => c.is_active).length,
    },
    {
      label: partial ? "Inactive (latest 100)" : "Inactive",
      value: items?.filter((c) => !c.is_active).length,
    },
  ];

  return (
    <div ref={root} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            data-enter
            className="rounded-2xl border bg-card p-5 shadow-sm"
          >
            <p className="flex items-center justify-between text-sm text-muted-foreground">
              {m.label}

              <Shapes
                aria-hidden
                className="size-5 text-primary"
              />
            </p>

            <p className="mt-2 font-heading text-3xl font-semibold tabular-nums">
              {m.value ?? "—"}
            </p>
          </div>
        ))}
      </div>

      <section
        data-enter
        aria-busy={table.isFetching}
        className="overflow-hidden rounded-2xl border bg-card shadow-sm"
      >
        <div className="flex flex-wrap gap-3 border-b p-4">
          <label className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border px-3 focus-within:ring-2 focus-within:ring-ring sm:max-w-sm">
            <Search
              aria-hidden
              className="size-4 text-muted-foreground"
            />

            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="Search categories"
              placeholder="Search name or slug"
              className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>

          <div className="flex items-center gap-2 text-muted-foreground">
            <ArrowDownUp
              aria-hidden
              className="size-4 shrink-0"
            />

            <CustomSelect
              aria-label="Sort categories"
              value={sortValue}
              onValueChange={(value) => {
                const selected = SORTS.find(
                  (sort) =>
                    `${sort.sortBy}:${sort.sortOrder}` === value,
                );

                if (!selected) return;

                setQuery((q) => ({
                  ...q,
                  sortBy: selected.sortBy,
                  sortOrder: selected.sortOrder,
                  page: 1,
                }));
              }}
              options={SORTS.map((sort) => ({
                value: `${sort.sortBy}:${sort.sortOrder}`,
                label: sort.label,
              }))}
              searchable={false}
              size="md"
              className="w-40"
            />
          </div>

          <button
            type="button"
            onClick={() => setDialog({ mode: "create" })}
            className="ml-auto flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-brand-hover active:scale-95"
          >
            <Plus aria-hidden className="size-4" />
            New category
          </button>
        </div>

        {table.isPending ? (
          <div
            role="status"
            aria-label="Loading categories"
            className="space-y-3 p-4"
          >
            {[1, 2, 3, 4, 5].map((i) => (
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
            <p>{table.error.message}</p>

            <button
              type="button"
              onClick={() => table.refetch()}
              className="mt-4 cursor-pointer rounded-lg border px-4 py-2 font-medium"
            >
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <p className="p-12 text-center text-sm text-muted-foreground">
            {query.search
              ? "No categories match your search."
              : "No categories yet. Create the first one."}
          </p>
        ) : (
          <ul className="divide-y">
            {rows.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
              >
                <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-accent text-primary">
                  <Shapes
                    aria-hidden
                    className="size-5"
                  />

                  {c.thumbnail_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.thumbnail_url}
                      alt=""
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                      className="absolute inset-0 size-full object-cover"
                    />
                  )}
                </span>

                <div className="min-w-32 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {c.name}
                  </p>

                  <p className="truncate text-xs text-muted-foreground">
                    {c.slug}
                  </p>
                </div>

                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    c.is_active
                      ? "bg-green-50 text-green-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {c.is_active ? "Active" : "Inactive"}
                </span>

                <div className="ml-auto flex gap-1.5">
                  <IconButton
                    label={`View ${c.name}`}
                    icon={Eye}
                    onClick={() =>
                      setDialog({
                        mode: "view",
                        category: c,
                      })
                    }
                  />

                  <IconButton
                    label={`Edit ${c.name}`}
                    icon={Pencil}
                    onClick={() =>
                      setDialog({
                        mode: "edit",
                        category: c,
                      })
                    }
                  />

                  <IconButton
                    label={`Delete ${c.name}`}
                    icon={Trash2}
                    onClick={() => setDeleting(c)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-end gap-3 border-t p-4 text-sm text-muted-foreground">
          <span>
            Page {query.page} of {pages}
          </span>

          <IconButton
            label="Previous page"
            icon={ChevronLeft}
            disabled={query.page <= 1}
            onClick={() =>
              setQuery((q) => ({
                ...q,
                page: q.page - 1,
              }))
            }
          />

          <IconButton
            label="Next page"
            icon={ChevronRight}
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
          />
        </div>
      </section>

      {dialog && (
        <BusinessCategoryDialog
          state={dialog}
          onClose={() => setDialog(null)}
        />
      )}

      {deleting && (
        <BusinessCategoryDeleteDialog
          category={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}