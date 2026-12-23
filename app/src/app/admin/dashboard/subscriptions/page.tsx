import type { Metadata } from "next";
import SubscriptionPlanTable from "@/modules/platform-admin-foundation/components/subscription-plans/SubscriptionPlanTable";

export const metadata: Metadata = { title: "Subscription plans" };

export default function SubscriptionPlansPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <h1 className="font-heading text-2xl font-semibold tracking-tight">Subscription plans</h1>
      <SubscriptionPlanTable />
    </div>
  );
}