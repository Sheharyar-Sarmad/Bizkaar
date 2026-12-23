"use client";

import type { ReactNode } from "react";

import AdminSidebar, {
  type AdminIdentity,
} from "@/components/navigation/AdminSidebar";

import AdminNotificationDropdown from
  "@/modules/admin-notifications/components/AdminNotificationDropdown";

import DottedScene from "@/components/animation/DottedScene";

interface AdminShellProps {
  children: ReactNode;
  admin: AdminIdentity;
  defaultCollapsed?: boolean;
}

export default function AdminShell({
  children,
  admin,
  defaultCollapsed = false,
}: AdminShellProps) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col lg:flex-row bg-background font-[family-name:var(--font-dm-sans)] text-foreground">

      {/* Animated 3D background */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <DottedScene />

        <div
          className="absolute inset-0 bg-gradient-to-br
            from-primary/[0.025] via-transparent
            to-primary/[0.015]"
        />
      </div>

      {/* Sidebar */}
      <div className="contents lg:relative lg:z-20 lg:block lg:shrink-0">
        <AdminSidebar
          admin={admin}
          logo="/logo.webp"
          defaultCollapsed={defaultCollapsed}
        />
      </div>

      {/* Main dashboard */}
      <div className="relative z-10 flex min-h-dvh min-w-0 flex-1 flex-col">

        <header className="sticky top-0 z-30 hidden h-[68px] shrink-0 items-center justify-end border-b border-border bg-card/95 px-6 lg:flex">
          <AdminNotificationDropdown />
        </header>

        <main className="relative min-w-0 flex-1">
          {children}
        </main>

      </div>
    </div>
  );
}