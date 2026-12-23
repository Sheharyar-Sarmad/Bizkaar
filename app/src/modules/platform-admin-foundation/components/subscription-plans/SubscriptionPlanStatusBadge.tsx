import { CircleCheck, CircleSlash, Globe, Lock } from "lucide-react";

export default function SubscriptionPlanStatusBadge({ isActive, isPublic }: { isActive: boolean; isPublic: boolean }) {
  const Status = isActive ? CircleCheck : CircleSlash;
  const Visibility = isPublic ? Globe : Lock;
  const base = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium";
  return (
    <span className="inline-flex gap-1.5">
      <span className={`${base} ${isActive ? "bg-green-50 text-green-800" : "bg-slate-100 text-slate-700"}`}>
        <Status aria-hidden className="size-3.5" />{isActive ? "Active" : "Inactive"}
      </span>
      <span className={`${base} bg-accent text-accent-foreground`}>
        <Visibility aria-hidden className="size-3.5" />{isPublic ? "Public" : "Private"}
      </span>
    </span>
  );
}