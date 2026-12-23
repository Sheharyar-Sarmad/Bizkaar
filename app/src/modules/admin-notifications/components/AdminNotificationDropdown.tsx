"use client";

import { useState } from "react";
import Link from "next/link";

import { ADMIN_ROUTES } from "@/components/navigation/admin-navigation";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAdminNotificationActions, useAdminNotifications, useAdminUnreadCount } from "../hooks/use-admin-notifications";
import AdminNotificationBell from "./AdminNotificationBell";
import AdminNotificationList from "./AdminNotificationList";

export default function AdminNotificationDropdown() {
  const [open, setOpen] = useState(false);
  const count = useAdminUnreadCount().data ?? 0;
  const list = useAdminNotifications({ page: 1, limit: 5 }, open);
  const actions = useAdminNotificationActions();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <AdminNotificationBell count={count} />
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={8} aria-label="Recent notifications" className="w-[min(24rem,calc(100vw-1.5rem))] gap-0 p-0 motion-reduce:animate-none">
        <div className="flex items-center justify-between gap-2 border-b border-border p-3">
          <h2 className="font-semibold">Notifications <span className="text-xs font-normal text-muted-foreground">{count} unread</span></h2>
          <Button type="button" variant="ghost" size="sm" disabled={count === 0 || actions.isMarkingAll} onClick={actions.markAllAsRead}>Mark all as read</Button>
        </div>
        <div data-lenis-prevent className="max-h-[min(23rem,60dvh)] overflow-y-auto overscroll-contain">
          <AdminNotificationList
            variant="compact"
            items={list.data?.items ?? []}
            loading={list.isPending}
            error={list.isError}
            onRetry={() => void list.refetch()}
            readingIds={actions.readingIds}
            deletingIds={actions.deletingIds}
            onMarkAsRead={actions.markAsRead}
            onDelete={actions.remove}
          />
        </div>
        <Link href={ADMIN_ROUTES.notifications} onClick={() => setOpen(false)} className="border-t border-border p-3 text-center text-sm font-medium text-primary outline-none hover:bg-accent focus-visible:bg-accent">
          View all notifications
        </Link>
      </PopoverContent>
    </Popover>
  );
}