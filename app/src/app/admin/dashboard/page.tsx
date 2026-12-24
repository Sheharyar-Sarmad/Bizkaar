import type { Metadata } from "next";

import {
  DashboardOverview,
} from "@/modules/platform-admin-dashboard/components/overview/dashboard-overview";

export const metadata: Metadata = {
  title: "Platform Dashboard | Bizkaar",
  description:
    "Monitor Bizkaar's platform performance, tenant activity, subscriptions, analytics, and infrastructure health from the Platform Admin Dashboard.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminDashboardPage() {
  return (
    <main className="min-w-0 w-full">
      <DashboardOverview />
    </main>
  );
}