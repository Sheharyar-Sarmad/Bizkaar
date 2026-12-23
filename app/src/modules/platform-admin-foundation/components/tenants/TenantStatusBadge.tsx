import { Ban, CircleCheck, CircleSlash, Clock } from "lucide-react";
import type { AccountStatus } from "../../domain/platform-admin.types";

const STATUS = {
  PENDING: { label: "Pending", icon: Clock, tone: "bg-amber-50 text-amber-800 ring-amber-200" },
  ACTIVE: { label: "Active", icon: CircleCheck, tone: "bg-green-50 text-green-800 ring-green-200" },
  SUSPENDED: { label: "Suspended", icon: Ban, tone: "bg-red-50 text-red-800 ring-red-200" },
  CLOSED: { label: "Closed", icon: CircleSlash, tone: "bg-slate-100 text-slate-700 ring-slate-200" },
} as const;

export default function TenantStatusBadge({ status }: { status: AccountStatus }) {
  const { label, icon: Icon, tone } = STATUS[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${tone}`}>
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  );
}