import { BellOff } from "lucide-react";

interface Props {
  title?: string;
  description?: string;
  variant?: "compact" | "full";
}

export default function AdminNotificationEmpty({
  title = "You're all caught up",
  description = "New notifications will appear here.",
  variant = "full",
}: Props) {
  return (
    <div className={`flex flex-col items-center px-6 text-center ${variant === "compact" ? "py-8" : "py-16"}`}>
      <BellOff aria-hidden className="size-8 text-muted-foreground" />
      <p className="mt-3 text-sm font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
    </div>
  );
}