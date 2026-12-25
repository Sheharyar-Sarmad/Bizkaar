import { Ban, CircleCheck, CircleSlash, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TENANT_ACCOUNT_STATUS_LABELS } from "../../constants/tenant.constants";
import type { TenantAccountStatus } from "../../domain/enums/tenant-account-status.enum";

const STYLES = {
  PENDING: [Clock, "bg-amber-500/15 text-amber-700 dark:text-amber-400"],
  ACTIVE: [CircleCheck, "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"],
  SUSPENDED: [Ban, "bg-destructive/10 text-destructive"],
  CLOSED: [CircleSlash, "bg-muted text-muted-foreground"],
} as const;

export function TenantStatusBadge({ status }: { status: TenantAccountStatus }) {
  const [Icon, tone] = STYLES[status];
  return (
    <Badge variant="outline" className={`border-transparent ${tone}`}>
      <Icon aria-hidden />
      {TENANT_ACCOUNT_STATUS_LABELS[status]}
    </Badge>
  );
}