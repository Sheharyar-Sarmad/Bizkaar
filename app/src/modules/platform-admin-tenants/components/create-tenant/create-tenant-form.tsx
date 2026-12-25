"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { BusinessCategory } from "@/modules/platform-admin-foundation/domain/platform-admin.types";
import { TENANT_DEFAULT_SETTINGS } from "../../constants/tenant.constants";
import { createTenantSchema } from "../../schemas/create-tenant.schema";
import { TenantOwnerFields } from "./tenant-owner-fields";

const schema = createTenantSchema.omit({ owner: true });
export type TenantFormValues = z.infer<typeof schema>;

const FIELDS = [
  ["name", "Tenant name"],
  ["slug", "Slug"],
  ["legal_name", "Legal name (optional)"],
  ["timezone", "Timezone"],
  ["locale", "Locale"],
] as const;

interface Props {
  categories: BusinessCategory[];
  categoriesLoading: boolean;
  pending: boolean;
  error: string | null;
  onSubmit: (values: TenantFormValues) => void;
  onCancel: () => void;
}

export function CreateTenantForm({ categories, categoriesLoading, pending, error, onSubmit, onCancel }: Props) {
  const { register, control, handleSubmit, setValue, formState: { errors, dirtyFields } } = useForm<TenantFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", slug: "", legal_name: "", business_category_id: "", ...TENANT_DEFAULT_SETTINGS },
  });

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-1">
      <div className="grid gap-x-3 sm:grid-cols-2">
        {FIELDS.map(([name, label]) => (
          <div key={name} className="space-y-1.5">
            <Label htmlFor={`tenant-${name}`}>{label}</Label>
            <Input id={`tenant-${name}`} aria-invalid={Boolean(errors[name])} aria-describedby={`tenant-${name}-error`}
              {...register(name, name === "name" ? {
                onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                  if (dirtyFields.slug) return;
                  setValue("slug", e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
                },
              } : undefined)} />
            <p id={`tenant-${name}-error`} className="h-4 truncate text-xs text-destructive">{errors[name]?.message}</p>
          </div>
        ))}
        <div className="space-y-1.5">
          <Label htmlFor="tenant-category">Business category</Label>
          <Controller control={control} name="business_category_id" render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} disabled={categoriesLoading}>
              <SelectTrigger id="tenant-category" className="w-full" aria-invalid={Boolean(errors.business_category_id)}>
                <SelectValue placeholder={categoriesLoading ? "Loading" : "Select a category"} />
              </SelectTrigger>
              <SelectContent position="popper">
                {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )} />
          <p className="h-4 truncate text-xs text-destructive">
            {errors.business_category_id ? "Select a category." : !categoriesLoading && categories.length === 0 ? "Create an active category first." : ""}
          </p>
        </div>
      </div>
      <TenantOwnerFields />
      <p role="alert" className="min-h-5 text-sm text-destructive">{error}</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>Cancel</Button>
        <Button type="submit" className="w-32" disabled={pending}>{pending ? "Creating…" : "Create tenant"}</Button>
      </div>
    </form>
  );
}