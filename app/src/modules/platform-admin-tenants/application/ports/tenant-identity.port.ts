export interface TenantOwnerInvitationInput {
  tenantId: string;
  email: string;
  firstName: string;
  lastName: string;
  redirectUrl?: string;
}

export interface TenantOwnerInvitationResult {
  invitationId: string;
  email: string;
  status: "PENDING";
}

export interface TenantIdentityPort {
  /**
   * Invite a tenant owner through the configured identity provider.
   *
   * The application must persist the tenant membership relationship
   * before considering the invitation workflow complete.
   */
  inviteTenantOwner(
    input: TenantOwnerInvitationInput,
  ): Promise<TenantOwnerInvitationResult>;
}