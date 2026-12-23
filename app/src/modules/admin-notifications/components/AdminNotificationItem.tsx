"use client";

import type { ReactNode } from "react";
import { formatDistanceToNow } from "date-fns";
import { Bell, Building2, Check, CreditCard, Loader2, ReceiptText, Server, ShieldAlert, Trash2, UserRound, type LucideIcon } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AdminNotification, AdminNotificationType } from "../domain/admin-notifications.types";

const ICONS: Record<AdminNotificationType, LucideIcon> = {
  SYSTEM: Server,
  TENANT: Building2,
  SUBSCRIPTION: ReceiptText,
  SECURITY: ShieldAlert,
  ACCOUNT: UserRound,
  PAYMENT: CreditCard,
  GENERAL: Bell,
};

const isKnownType = (type: string): type is AdminNotificationType => Object.hasOwn(ICONS, type);

function Action({ label, busy, disabled, onClick, children }: { label: string; busy: boolean; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation();
            onClick();
          }}
          className="grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
        >
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" /> : children}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export interface AdminNotificationItemProps {
  notification: AdminNotification;
  variant?: "compact" | "full";
  isReading?: boolean;
  isDeleting?: boolean;
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function AdminNotificationItem({ notification, variant = "full", isReading = false, isDeleting = false, onMarkAsRead, onDelete }: AdminNotificationItemProps) {
  const { id, type, title, message, is_read, created_at } = notification;
  const Icon = isKnownType(type) ? ICONS[type] : Bell;
  const busy = isReading || isDeleting;

  return (
    <article data-item className={`flex gap-3 ${variant === "compact" ? "h-[92px] p-3" : "h-[104px] p-4"} ${is_read ? "" : "bg-primary/5"}`}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${is_read ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}`}>
        <Icon aria-hidden className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className={`truncate text-sm ${is_read ? "font-medium" : "font-semibold"}`} title={title}>
          {!is_read && <span className="sr-only">Unread: </span>}
          {title}
        </h3>
        <p className={`mt-0.5 break-words text-sm text-muted-foreground ${variant === "compact" ? "line-clamp-1" : "line-clamp-2"}`} title={message}>{message}</p>
        <time dateTime={created_at.toISOString()} className="mt-1 block text-xs text-muted-foreground">
          {formatDistanceToNow(created_at, { addSuffix: true })}
        </time>
      </div>
      <div className="flex shrink-0 items-start">
        {!is_read && (
          <Action label="Mark as read" busy={isReading} disabled={busy} onClick={() => onMarkAsRead(id)}>
            <Check aria-hidden className="size-4" />
          </Action>
        )}
        <Action label="Delete notification" busy={isDeleting} disabled={busy} onClick={() => onDelete(id)}>
          <Trash2 aria-hidden className="size-4" />
        </Action>
      </div>
    </article>
  );
}