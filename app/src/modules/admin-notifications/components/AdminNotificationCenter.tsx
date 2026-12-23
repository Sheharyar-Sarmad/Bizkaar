"use client";

import { useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

import { Button } from "@/components/ui/button";
import { useAdminNotificationActions, useAdminNotifications, type NotificationFilter } from "../hooks/use-admin-notifications";
import AdminNotificationList from "./AdminNotificationList";

gsap.registerPlugin(useGSAP);

const FILTERS: { value: NotificationFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "read", label: "Read" },
];

export default function AdminNotificationCenter() {
  const ref = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [page, setPage] = useState(1);
  const list = useAdminNotifications({ page, limit: 20, filter });
  const totals = useAdminNotifications({ page: 1, limit: 1 });
  const actions = useAdminNotificationActions();

  // Deleting or reading the last row on a page must not strand the user there.
  if (list.data && !list.isPlaceholderData && page > Math.max(list.data.totalPages, 1)) {
    setPage(Math.max(list.data.totalPages, 1));
  }

  useGSAP(() => {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from(ref.current, { opacity: 0, duration: 0.25, clearProps: "all" });
    });
  });

  const total = totals.data?.totalItems;
  const unread = totals.data?.unreadCount;
  const metrics = [
    { label: "Total", value: total },
    { label: "Unread", value: unread },
    { label: "Read", value: total === undefined || unread === undefined ? undefined : total - unread },
  ];

  return (
    <div ref={ref} className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Platform updates for your account{unread === undefined ? "." : `. ${unread} unread.`}
          </p>
        </div>
        <Button type="button" variant="outline" disabled={!unread || actions.isMarkingAll} onClick={actions.markAllAsRead}>
          {actions.isMarkingAll ? "Marking..." : "Mark all as read"}
        </Button>
      </header>

      <dl className="grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card">
        {metrics.map(({ label, value }) => (
          <div key={label} className="p-4">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{value ?? "–"}</dd>
          </div>
        ))}
      </dl>

      <section aria-label="Notification list" aria-busy={list.isFetching}>
        <div role="group" aria-label="Filter notifications" className="mb-3 flex gap-1">
          {FILTERS.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={filter === value ? "default" : "ghost"}
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setPage(1);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <AdminNotificationList
            items={list.data?.items ?? []}
            loading={list.isPending || (list.isPlaceholderData && list.isFetching)}
            error={list.isError}
            emptyTitle={filter === "read" ? "No read notifications" : undefined}
            onRetry={() => void list.refetch()}
            readingIds={actions.readingIds}
            deletingIds={actions.deletingIds}
            onMarkAsRead={actions.markAsRead}
            onDelete={actions.remove}
            pagination={list.data && { page, totalPages: list.data.totalPages, busy: list.isFetching, onChange: setPage }}
          />
        </div>
      </section>
    </div>
  );
}