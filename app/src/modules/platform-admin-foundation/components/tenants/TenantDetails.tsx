"use client";

import { useState } from "react";
import { Building2, Check, Copy, Fingerprint, Globe } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Tenant, TenantAccount } from "../../domain/platform-admin.types";
import TenantStatusBadge from "./TenantStatusBadge";

export const formatDate = (value: Date | string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(value));

interface Props {
  tenant: Tenant | null;
  categoryName?: string;
  account?: TenantAccount;
  onClose: () => void;
}

export default function TenantDetails({ tenant, categoryName, account, onClose }: Props) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setCopied(null);
    }
  }

  const sections = tenant && [
    { title: "Business", icon: Building2, rows: [
      ["Legal name", tenant.legal_name ?? "Not provided"],
      ["Category", categoryName ?? "Unavailable"],
    ] },
    { title: "Regional settings", icon: Globe, rows: [
      ["Timezone", tenant.timezone], ["Locale", tenant.locale],
    ] },
    { title: "Record", icon: Fingerprint, rows: [
      ["Tenant ID", tenant.id, "copy"], ["Slug", tenant.slug, "copy"],
      ["Created", formatDate(tenant.created_at)], ["Updated", formatDate(tenant.updated_at)],
    ] },
  ];

  return (
    <Sheet open={Boolean(tenant)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent data-lenis-prevent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b p-6">
          <SheetTitle className="font-heading text-xl">{tenant?.name}</SheetTitle>
          <SheetDescription>Tenant profile</SheetDescription>
          {account && <TenantStatusBadge status={account.account_status} />}
        </SheetHeader>
        <div className="space-y-6 px-6 pb-8">
          {sections?.map(({ title, icon: Icon, rows }) => (
            <section key={title}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Icon aria-hidden className="size-4 text-primary" />{title}
              </h3>
              <dl className="divide-y rounded-xl border bg-card px-4">
                {rows.map(([label, value, action]) => (
                  <div key={label} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="flex min-w-0 items-center gap-2 font-medium">
                      <span className="break-all text-right">{value}</span>
                      {action && (
                        <button type="button" onClick={() => copy(value)} aria-label={`Copy ${label}`} title={`Copy ${label}`}
                          className="cursor-pointer rounded-md p-1.5 text-muted-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                          {copied === value ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
                        </button>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}