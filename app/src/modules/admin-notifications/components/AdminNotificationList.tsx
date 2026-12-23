"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { AdminNotification } from "../domain/admin-notifications.types";
import AdminNotificationEmpty from "./AdminNotificationEmpty";
import AdminNotificationItem from "./AdminNotificationItem";
import AdminNotificationSkeleton from "./AdminNotificationSkeleton";

gsap.registerPlugin(useGSAP);

export interface AdminNotificationListProps {
  items: AdminNotification[];
  variant?: "compact" | "full";
  loading?: boolean;
  error?: boolean;
  emptyTitle?: string;
  readingIds: string[];
  deletingIds: string[];
  onRetry: () => void;
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
  pagination?: { page: number; totalPages: number; busy: boolean; onChange: (page: number) => void };
}

export default function AdminNotificationList({ items, variant = "full", loading, error, emptyTitle, readingIds, deletingIds, onRetry, onMarkAsRead, onDelete, pagination }: AdminNotificationListProps) {
  const ref = useRef<HTMLDivElement>(null);
  const hasItems = items.length > 0;

  useGSAP(() => {
    if (!hasItems) return;
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from("[data-item]", { opacity: 0, y: 6, duration: 0.2, stagger: 0.03, clearProps: "all" });
    });
  }, { scope: ref, dependencies: [hasItems] });

  if (loading) return <AdminNotificationSkeleton variant={variant} />;
  if (error && !hasItems) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center text-sm">
        <p>Notifications could not be loaded.</p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>Try again</Button>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div ref={ref} className="divide-y divide-border">
        {items.map((item) => (
          <AdminNotificationItem
            key={item.id}
            notification={item}
            variant={variant}
            isReading={readingIds.includes(item.id)}
            isDeleting={deletingIds.includes(item.id)}
            onMarkAsRead={onMarkAsRead}
            onDelete={onDelete}
          />
        ))}
      </div>
      {!hasItems && <AdminNotificationEmpty variant={variant} title={emptyTitle} />}
      {pagination && pagination.totalPages > 1 && (
        <nav aria-label="Notification pages" className="flex items-center justify-between border-t border-border p-3">
          <Button type="button" variant="outline" size="sm" disabled={pagination.busy || pagination.page <= 1} onClick={() => pagination.onChange(pagination.page - 1)}>Previous</Button>
          <span className="text-sm text-muted-foreground">Page {pagination.page} of {pagination.totalPages}</span>
          <Button type="button" variant="outline" size="sm" disabled={pagination.busy || pagination.page >= pagination.totalPages} onClick={() => pagination.onChange(pagination.page + 1)}>Next</Button>
        </nav>
      )}
    </TooltipProvider>
  );
}