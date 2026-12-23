"use client";

import { LoaderCircle, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { BusinessCategory } from "../../domain/platform-admin.types";
import { useDeleteCategory } from "../../hooks/use-business-categories";

export default function BusinessCategoryDeleteDialog({ category, onClose }: { category: BusinessCategory; onClose: () => void }) {
  const remove = useDeleteCategory();

  return (
    <AlertDialog open onOpenChange={(open) => { if (!open && !remove.isPending) onClose(); }}>
      <AlertDialogContent className="[&_button]:cursor-pointer">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{category.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently removes the category. A category assigned to a tenant can’t be deleted.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {remove.isError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{remove.error.message}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <button type="button" disabled={remove.isPending}
            onClick={() => remove.mutate(category.id, { onSuccess: onClose })}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {remove.isPending ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <Trash2 aria-hidden className="size-4" />}
            Delete category
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}