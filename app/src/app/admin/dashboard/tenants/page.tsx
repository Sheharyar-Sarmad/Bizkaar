import type { Metadata } from "next";

import { TenantTable } from "@/modules/platform-admin-tenants/components/tenants/tenant-table";

export const metadata: Metadata = {
  title: "Tenants | Bizkaar Platform Admin",
  description:
    "Manage registered businesses, review tenant accounts, and inspect tenant profiles across Bizkaar.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function TenantsPage() {
  return (
    <main className="mx-auto w-full min-w-0 max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <TenantTable />
    </main>
  );
}
