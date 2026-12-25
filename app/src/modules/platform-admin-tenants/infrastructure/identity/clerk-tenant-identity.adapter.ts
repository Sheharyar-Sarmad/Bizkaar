import "server-only";

import { clerkConfig } from "@/config/clerk.config";

import type {
  TenantIdentityPort,
  TenantOwnerInvitationInput,
  TenantOwnerInvitationResult,
} from "../../application/ports/tenant-identity.port";

interface ClerkInvitationResponse {
  id: string;
  email_address: string;
  status: string;
}

export class ClerkTenantIdentityAdapter implements TenantIdentityPort {
  public async inviteTenantOwner(
    input: TenantOwnerInvitationInput,
  ): Promise<TenantOwnerInvitationResult> {
    const secretKey = clerkConfig.secretKey;

    if (!secretKey) {
      throw new Error("Clerk server credentials are not configured.");
    }

    const response = await fetch("https://api.clerk.com/v1/invitations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email_address: input.email,
        redirect_url: input.redirectUrl,
        notify: true,
        public_metadata: {
          tenantId: input.tenantId,
          tenantRole: "OWNER",
        },
      }),
      cache: "no-store",
    });

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      console.error("[Clerk Tenant Invitation] Request failed:", {
        status: response.status,
      });

      throw new Error(
        "Clerk could not create the tenant owner invitation.",
      );
    }

    const invitation = payload as ClerkInvitationResponse;

    if (!invitation?.id || !invitation.email_address) {
      throw new Error("Clerk returned an invalid invitation response.");
    }

    return {
      invitationId: invitation.id,
      email: invitation.email_address,
      status: "PENDING",
    };
  }
}
