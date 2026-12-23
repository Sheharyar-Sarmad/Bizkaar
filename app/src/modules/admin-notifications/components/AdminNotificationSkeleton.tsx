import { Skeleton } from "@/components/ui/skeleton";

interface Props {
  count?: number;
  variant?: "compact" | "full";
}

export default function AdminNotificationSkeleton({ count = 4, variant = "full" }: Props) {
  return (
    <div role="status" aria-label="Loading notifications" className="divide-y divide-border">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={`flex gap-3 ${variant === "compact" ? "h-[92px] p-3" : "h-[104px] p-4"}`}>
          <Skeleton className="size-9 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}