"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { BusinessCategory } from "@/modules/platform-admin-foundation/domain/platform-admin.types";
import type { TenantListQueryDto } from "../../application/dto/tenant-list-query.dto";
import { TENANT_ACCOUNT_STATUS_LABELS, TENANT_LIST_LIMITS } from "../../constants/tenant.constants";
import { isTenantAccountStatus, TENANT_ACCOUNT_STATUSES } from "../../domain/enums/tenant-account-status.enum";

interface Props {
  query: TenantListQueryDto;
  categories: BusinessCategory[];
  onChange: (patch: Partial<TenantListQueryDto>) => void;
  onReset: () => void;
}

export function TenantFilters({ query, categories, onChange, onReset }: Props) {
  const [search, setSearch] = useState(query.search ?? "");

  useEffect(() => {
    const next = search.trim() || undefined;
    if (next === query.search) return;
    const timer = setTimeout(() => onChange({ search: next }), 300);
    return () => clearTimeout(timer);
  }, [search, query.search, onChange]);

  return (
    <div className="flex flex-col gap-2 border-b p-4 sm:flex-row">
      <div className="relative flex-1">
        <Search aria-hidden className="absolute top-2 left-2.5 size-4 text-muted-foreground" />
        <Input aria-label="Search tenants" placeholder="Search name, legal name or slug" className="pl-8"
          maxLength={TENANT_LIST_LIMITS.maximumSearchLength} value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Select value={query.accountStatus ?? "all"}
        onValueChange={(v) => onChange({ accountStatus: isTenantAccountStatus(v) ? v : undefined })}>
        <SelectTrigger aria-label="Account status" className="w-full sm:w-40"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {TENANT_ACCOUNT_STATUSES.map((s) => <SelectItem key={s} value={s}>{TENANT_ACCOUNT_STATUS_LABELS[s]}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={query.businessCategoryId ?? "all"}
        onValueChange={(v) => onChange({ businessCategoryId: v === "all" ? undefined : v })}>
        <SelectTrigger aria-label="Business category" className="w-full sm:w-48"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All categories</SelectItem>
          {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button variant="ghost" onClick={onReset}>Reset</Button>
    </div>
  );
}