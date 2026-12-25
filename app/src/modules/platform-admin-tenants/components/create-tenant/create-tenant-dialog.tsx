"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { BusinessCategory } from "@/modules/platform-admin-foundation/domain/platform-admin.types";
import { useCreateTenant } from "../../hooks/use-create-tenant";
import { CreateTenantForm } from "./create-tenant-form";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: BusinessCategory[];
  categoriesLoading: boolean;
}

export function CreateTenantDialog({ open, onOpenChange, categories, categoriesLoading }: Props) {
  const create = useCreateTenant();
  const change = (next: boolean) => {
    if (create.isPending) return;
    if (!next) create.reset();
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent data-lenis-prevent onInteractOutside={(e) => e.preventDefault()}
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg motion-reduce:animate-none">
        <DialogHeader>
          <DialogTitle>New tenant</DialogTitle>
          <DialogDescription>Register a business on Bizkaar.</DialogDescription>
        </DialogHeader>
        <CreateTenantForm categories={categories} categoriesLoading={categoriesLoading} pending={create.isPending}
          error={create.error?.message ?? null} onCancel={() => change(false)}
          onSubmit={(values) => create.mutate(values, { onSuccess: () => { create.reset(); onOpenChange(false); } })} />
      </DialogContent>
    </Dialog>
  );
}