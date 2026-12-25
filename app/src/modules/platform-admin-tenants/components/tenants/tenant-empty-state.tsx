import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  searching: boolean;
  filtered: boolean;
  onReset: () => void;
  onCreate: () => void;
}

export function TenantEmptyState({ searching, filtered, onReset, onCreate }: Props) {
  const narrowed = searching || filtered;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center motion-safe:animate-in motion-safe:fade-in">
      <Building2 aria-hidden className="size-8 text-muted-foreground" />
      <p className="font-medium">
        {searching ? "No tenants match your search" : filtered ? "No tenants match these filters" : "No tenants yet"}
      </p>
      <Button variant={narrowed ? "outline" : "default"} onClick={narrowed ? onReset : onCreate}>
        {narrowed ? "Reset filters" : "Create tenant"}
      </Button>
    </div>
  );
}