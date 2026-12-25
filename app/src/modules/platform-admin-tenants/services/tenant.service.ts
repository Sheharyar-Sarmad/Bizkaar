import "server-only";

import type { CreateTenantCommand } from "../application/dto/create-tenant.dto";
import type { TenantListQueryDto } from "../application/dto/tenant-list-query.dto";

import type { TenantIdentityPort } from "../application/ports/tenant-identity.port";
import type { TenantRepositoryPort } from "../application/ports/tenant.repository.port";

import { CreateTenantUseCase } from "../application/use-cases/create-tenant.use-case";
import { GetTenantUseCase } from "../application/use-cases/get-tenant.use-case";
import { ListTenantsUseCase } from "../application/use-cases/list-tenants.use-case";

import type {
  TenantListResult,
  TenantWithAccount,
} from "../domain/types/tenant.types";

export class TenantService {
  private readonly createTenantUseCase: CreateTenantUseCase;
  private readonly getTenantUseCase: GetTenantUseCase;
  private readonly listTenantsUseCase: ListTenantsUseCase;

  constructor(
    private readonly repository: TenantRepositoryPort,
    private readonly identity: TenantIdentityPort,
  ) {
    this.createTenantUseCase = new CreateTenantUseCase(repository);
    this.getTenantUseCase = new GetTenantUseCase(repository);
    this.listTenantsUseCase = new ListTenantsUseCase(repository);
  }

  public async list(
    query: TenantListQueryDto,
  ): Promise<TenantListResult> {
    return this.listTenantsUseCase.execute(query);
  }

  public async get(tenantId: string): Promise<TenantWithAccount> {
    return this.getTenantUseCase.execute(tenantId);
  }

  public async create(
    command: CreateTenantCommand,
  ): Promise<TenantWithAccount> {
    const tenant = await this.createTenantUseCase.execute(command);

    if (!command.owner) {
      return tenant;
    }

    const membership = await this.repository.createOwnerMembership({
      tenant_id: tenant.tenant.id,
      email: command.owner.email.trim().toLowerCase(),
      first_name: command.owner.first_name.trim(),
      last_name: command.owner.last_name.trim(),
      role: "OWNER",
      invited_by_admin_id: command.created_by_admin_id,
    });

    try {
      const invitation = await this.identity.inviteTenantOwner({
        tenantId: tenant.tenant.id,
        email: command.owner.email.trim().toLowerCase(),
        firstName: command.owner.first_name.trim(),
        lastName: command.owner.last_name.trim(),
      });

      await this.repository.updateInvitationId(
        membership.id,
        invitation.invitationId,
      );
    } catch (error) {
      console.error("[Tenant Service] Owner invitation pending recovery:", {
        tenantId: tenant.tenant.id,
        membershipId: membership.id,
      });

      throw new Error(
        "Tenant was created, but the owner invitation could not be completed. Retry the invitation from tenant management.",
        { cause: error },
      );
    }

    return tenant;
  }
}
