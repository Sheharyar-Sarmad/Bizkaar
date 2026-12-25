"use client";

import { useCallback, useState } from "react";
import { ArrowDown, ArrowUp, MoreHorizontal, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCategories } from "@/modules/platform-admin-foundation/hooks/use-business-categories";
import type { TenantListQueryDto } from "../../application/dto/tenant-list-query.dto";
import { TENANT_LIST_DEFAULTS } from "../../constants/tenant.constants";
import { useTenants } from "../../hooks/use-tenants";
import { CreateTenantDialog } from "../create-tenant/create-tenant-dialog";
import { TENANT_COLUMNS, type TenantColumn } from "./tenant-columns";
import { TenantDetails } from "./tenant-details";
import { TenantEmptyState } from "./tenant-empty-state";
import { TenantFilters } from "./tenant-filters";

export function TenantTable() {
  const [query, setQuery] = useState<TenantListQueryDto>({ ...TENANT_LIST_DEFAULTS });
  const [resetKey, setResetKey] = useState(0);
  const [selected, setSelected] = useState<string>();
  const [creating, setCreating] = useState(false);

  const tenants = useTenants(query);
  const categories = useCategories({ page: 1, limit: 100, search: "", sortBy: "name", sortOrder: "asc" });
  const categoryList = categories.data?.items ?? [];
  const categoryName = (id: string) => categoryList.find((c) => c.id === id)?.name ?? "Unavailable";

  const patch = useCallback((next: Partial<TenantListQueryDto>) => setQuery((q) => ({ ...q, ...next, page: 1 })), []);
  const reset = () => {
    setQuery({ ...TENANT_LIST_DEFAULTS });
    setResetKey((k) => k + 1);
  };
  const sort = (column: NonNullable<TenantColumn["sortBy"]>) =>
    patch({ sortBy: column, sortOrder: query.sortBy === column && query.sortOrder === "asc" ? "desc" : "asc" });

  const rows = tenants.data?.items ?? [];
  const page = query.page ?? 1;
  const pages = Math.max(1, tenants.data?.totalPages ?? 1);
  const SortIcon = query.sortOrder === "asc" ? ArrowUp : ArrowDown;

  return (
    <div className="space-y-4">
      <div className="flex min-h-14 items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Tenants</h1>
          <p className="text-sm text-muted-foreground">Businesses registered on Bizkaar.</p>
        </div>
        <Button size="lg" onClick={() => setCreating(true)}><Plus aria-hidden />New tenant</Button>
      </div>

      <section className="overflow-hidden rounded-xl border bg-card" aria-busy={tenants.isFetching}>
        <TenantFilters key={resetKey} query={query} categories={categoryList} onChange={patch} onReset={reset} />

        {/* Height of the header plus 10 rows, so loading and paging never move the footer. */}
        <div className="h-[37.5rem] overflow-auto">
          {tenants.isError ? (
            <div role="alert" className="flex h-full flex-col items-center justify-center gap-3">
              <p>{tenants.error.message}</p>
              <Button variant="outline" onClick={() => tenants.refetch()}>Try again</Button>
            </div>
          ) : !tenants.isPending && rows.length === 0 ? (
            <TenantEmptyState searching={Boolean(query.search)} filtered={Boolean(query.accountStatus || query.businessCategoryId)}
              onReset={reset} onCreate={() => setCreating(true)} />
          ) : (
            <Table className={`table-fixed transition-opacity ${tenants.isPlaceholderData ? "opacity-60" : ""}`}>
              <TableHeader>
                <TableRow>
                  {TENANT_COLUMNS.map((column) => (
                    <TableHead key={column.key} className={column.className}
                      aria-sort={column.sortBy && query.sortBy === column.sortBy ? (query.sortOrder === "asc" ? "ascending" : "descending") : undefined}>
                      {column.sortBy ? (
                        <button type="button" className="flex items-center gap-1" onClick={() => column.sortBy && sort(column.sortBy)}>
                          {column.header}
                          <SortIcon aria-hidden className={`size-3 ${query.sortBy === column.sortBy ? "" : "invisible"}`} />
                        </button>
                      ) : column.header}
                    </TableHead>
                  ))}
                  <TableHead className="w-14"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tenants.isPending ? Array.from({ length: 10 }, (_, i) => (
                  <TableRow key={i} className="h-14">
                    <TableCell colSpan={TENANT_COLUMNS.length + 1}><Skeleton className="h-9" /></TableCell>
                  </TableRow>
                )) : rows.map((row) => (
                  <TableRow key={row.tenant.id} className="h-14 motion-safe:animate-in motion-safe:fade-in">
                    {TENANT_COLUMNS.map((column) => (
                      <TableCell key={column.key} className={column.className}>{column.cell(row, categoryName)}</TableCell>
                    ))}
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`Actions for ${row.tenant.name}`}><MoreHorizontal aria-hidden /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem onSelect={() => setSelected(row.tenant.id)}>View details</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => void navigator.clipboard.writeText(row.tenant.id)}>Copy tenant ID</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        <div className="flex h-14 items-center justify-between border-t px-4 text-sm text-muted-foreground">
          <span aria-live="polite">{tenants.data ? `${tenants.data.totalItems} tenants · page ${page} of ${pages}` : "Loading"}</span>
          <div className="flex gap-2">
            <Button variant="outline" disabled={page <= 1} onClick={() => setQuery((q) => ({ ...q, page: page - 1 }))}>Previous</Button>
            <Button variant="outline" disabled={page >= pages || tenants.isPlaceholderData}
              onClick={() => setQuery((q) => ({ ...q, page: page + 1 }))}>Next</Button>
          </div>
        </div>
      </section>

      <TenantDetails tenantId={selected} categoryName={categoryName} onClose={() => setSelected(undefined)} />
      <CreateTenantDialog open={creating} onOpenChange={setCreating}
        categories={categoryList.filter((c) => c.is_active)} categoriesLoading={categories.isPending} />
    </div>
  );
}