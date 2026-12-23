
"use client";

import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { BusinessCategory } from "../../domain/platform-admin.types";
import BusinessCategoryForm from "./BusinessCategoryForm";

export type CategoryDialogState =
  | { mode: "create" }
  | { mode: "edit" | "view"; category: BusinessCategory };

export default function BusinessCategoryDialog({
  state,
  onClose,
}: {
  state: CategoryDialogState;
  onClose: () => void;
}) {
  const [dirty, setDirty] = useState(false);

  const category =
    state.mode === "create" ? undefined : state.category;

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        onInteractOutside={(event) => {
          if (dirty) event.preventDefault();
        }}
        className="
          max-h-[90dvh]
          overflow-y-auto
          scrollbar-hidden
          p-6
          sm:max-w-lg
          [&_button]:cursor-pointer
        "
      >
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">
            {state.mode === "create"
              ? "New category"
              : state.mode === "edit"
                ? "Edit category"
                : category?.name}
          </DialogTitle>

          <DialogDescription>
            {state.mode === "view"
              ? "Category details"
              : "Categories assigned to a tenant can’t be changed."}
          </DialogDescription>
        </DialogHeader>

        {state.mode === "view" ? (
          <dl className="divide-y rounded-xl border px-4">
            {[
              ["Slug", state.category.slug],
              [
                "Description",
                state.category.description ?? "Not provided",
              ],
              [
                "Status",
                state.category.is_active ? "Active" : "Inactive",
              ],
              ["Display order", state.category.display_order],
              [
                "Created",
                new Date(state.category.created_at).toLocaleDateString(
                  "en",
                  { dateStyle: "medium" },
                ),
              ],
              [
                "Updated",
                new Date(state.category.updated_at).toLocaleDateString(
                  "en",
                  { dateStyle: "medium" },
                ),
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-6 py-3"
              >
                <dt className="text-muted-foreground">{label}</dt>

                <dd className="min-w-0 break-words text-right font-medium">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <BusinessCategoryForm
            category={category}
            onDone={onClose}
            onDirtyChange={setDirty}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
