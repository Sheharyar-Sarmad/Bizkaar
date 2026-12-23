export interface AuthDividerProps { label?: string }

export function AuthDivider({ label }: AuthDividerProps) {
  return (
    <div role="separator" aria-label={label} className="my-6 flex items-center gap-3 text-xs font-medium text-muted-foreground">
      <span className="h-px flex-1 bg-border" />
      {label}
      {label && <span className="h-px flex-1 bg-border" />}
    </div>
  );
}
