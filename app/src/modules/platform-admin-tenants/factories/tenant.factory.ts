import "server-only";

import { PostgresTenantRepository } from "../infrastructure/repositories/postgres-tenant.repository";
import { ClerkTenantIdentityAdapter } from "../infrastructure/identity/clerk-tenant-identity.adapter";

import { TenantService } from "../services/tenant.service";

export function createTenantService() {
  return new TenantService(
    new PostgresTenantRepository(),
    new ClerkTenantIdentityAdapter(),
  );
}

export const tenantService = createTenantService();
