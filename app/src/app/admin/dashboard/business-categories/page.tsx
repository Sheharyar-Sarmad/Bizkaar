
import type { Metadata } from "next";

import BusinessCategoryTable from "@/modules/platform-admin-foundation/components/business-categories/BusinessCategoryTable";

export const metadata: Metadata = {
  title: "Business Categories",
  description: "Manage business categories across the Bizkaar platform.",
};

export default function BusinessCategoriesPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Business Categories
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Create and manage the business categories available across Bizkaar.
        </p>
      </header>

      <BusinessCategoryTable />
    </div>
  );
}
