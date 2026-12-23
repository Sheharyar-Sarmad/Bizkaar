"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { SubscriptionPlan } from "../../domain/platform-admin.types";
import SubscriptionPlanForm from "./SubscriptionPlanForm";

export default function SubscriptionPlanDialog({ plan, onClose }: { plan?: SubscriptionPlan; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      {/* Backdrop clicks are ignored so typed input isn't lost. */}
      <DialogContent onInteractOutside={(e) => e.preventDefault()} className="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-xl [&_button]:cursor-pointer">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">{plan ? "Edit plan" : "New plan"}</DialogTitle>
          <DialogDescription>A plan used by a tenant subscription can’t be changed.</DialogDescription>
        </DialogHeader>
        <SubscriptionPlanForm plan={plan} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}