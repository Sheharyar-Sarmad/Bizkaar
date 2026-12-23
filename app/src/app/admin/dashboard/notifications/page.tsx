import type { Metadata } from "next";

import AdminNotificationCenter from
  "@/modules/admin-notifications/components/AdminNotificationCenter";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return <AdminNotificationCenter />;
}