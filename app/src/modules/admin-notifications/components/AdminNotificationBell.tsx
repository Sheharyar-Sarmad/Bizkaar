"use client";

import type { ComponentProps } from "react";
import { Bell, Loader2 } from "lucide-react";
import AdminNotificationBadge from "./AdminNotificationBadge";

export interface AdminNotificationBellProps extends ComponentProps<"button"> {
  count: number;
  loading?: boolean;
}

export default function AdminNotificationBell({ count, loading = false, disabled, className = "", ...props }: AdminNotificationBellProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || loading}
      aria-busy={loading}
      aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}
      className={`relative grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 ${className}`}
    >
      {loading ? <Loader2 aria-hidden className="size-5 animate-spin motion-reduce:animate-none" /> : <Bell aria-hidden className="size-5" />}
      <AdminNotificationBadge count={count} variant="compact" decorative className="absolute right-0.5 top-0.5" />
    </button>
  );
}