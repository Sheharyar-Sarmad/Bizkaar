/** Shows no inputs: nothing may be collected that the backend cannot store. */
export function TenantOwnerFields() {
  return (
    <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
      Owner invitations aren’t available yet. The tenant is created with a pending account.
    </p>
  );
}