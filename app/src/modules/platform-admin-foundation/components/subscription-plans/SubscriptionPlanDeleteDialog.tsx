"use client";

import { Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { SubscriptionPlan } from "../../domain/platform-admin.types";
import { useDeletePlan } from "../../hooks/use-subscription-plans";

export default function SubscriptionPlanDeleteDialog({ plan, onClose }: { plan: SubscriptionPlan; onClose: () => void }) {
  const remove = useDeletePlan();
  return (
    <AlertDialog open onOpenChange={(open) => { if (!open && !remove.isPending) onClose(); }}>
      <AlertDialogContent className="[&_button]:cursor-pointer">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{plan.name}”?</AlertDialogTitle>
          <AlertDialogDescription>This is permanent. A plan used by a tenant subscription can’t be deleted.</AlertDialogDescription>
        </AlertDialogHeader>
        {remove.isError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{remove.error.message}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(plan.id, { onSuccess: onClose })}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            <Trash2 aria-hidden className="size-4" />{remove.isPending ? "Deleting…" : "Delete plan"}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}