import {
  TenantNotFoundError,
  TenantValidationError,
} from "../../domain/errors/tenant.errors";

import type {
  TenantWithAccount,
} from "../../domain/types/tenant.types";

import type {
  TenantRepositoryPort,
} from "../ports/tenant.repository.port";

export class GetTenantUseCase {
  constructor(
    private readonly tenantRepository: TenantRepositoryPort,
  ) {}

  public async execute(
    tenantId: string,
  ): Promise<TenantWithAccount> {
    const normalizedId = tenantId?.trim();

    if (!normalizedId) {
      throw new TenantValidationError(
        "Tenant ID is required.",
      );
    }

    const tenant = await this.tenantRepository.findById(
      normalizedId,
    );

    if (!tenant) {
      throw new TenantNotFoundError();
    }

    return tenant;
  }
}