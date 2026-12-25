import type { Metadata } from "next";
import TenantTable from "@/modules/platform-admin-foundation/components/tenants/TenantTable";

export const metadata: Metadata = { title: "Tenants" };

export default function TenantsPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Tenants</h1>
        <p className="mt-1 text-sm text-muted-foreground">Businesses registered on Bizkaar.</p>
      </header>
      <TenantTable />
    </div>
  );
}