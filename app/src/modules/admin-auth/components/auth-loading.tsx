import { LoaderCircle } from "lucide-react";

export interface AuthLoadingProps { message?: string }

export function AuthLoading({ message = "Checking your access..." }: AuthLoadingProps) {
  return (
    <div role="status" className="flex min-h-28 flex-col items-center justify-center gap-3 text-center">
      <LoaderCircle aria-hidden className="size-7 text-primary motion-safe:animate-spin" strokeWidth={1.75} />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
