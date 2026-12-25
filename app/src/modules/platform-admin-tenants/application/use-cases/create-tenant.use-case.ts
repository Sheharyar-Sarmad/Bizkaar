import {
  TenantValidationError,
} from "../../domain/errors/tenant.errors";

import type { TenantWithAccount } from "../../domain/types/tenant.types";

import type {
  CreateTenantCommand,
} from "../dto/create-tenant.dto";

import {
  toTenantCreateInput,
} from "../dto/create-tenant.dto";

import type {
  TenantRepositoryPort,
} from "../ports/tenant.repository.port";

export class CreateTenantUseCase {
  constructor(
    private readonly tenantRepository: TenantRepositoryPort,
  ) {}

  public async execute(
    command: CreateTenantCommand,
  ): Promise<TenantWithAccount> {
    this.validate(command);

    const input = toTenantCreateInput(command);

    return this.tenantRepository.create(input);
  }

  private validate(command: CreateTenantCommand): void {
    if (!command.name?.trim()) {
      throw new TenantValidationError(
        "Tenant name is required.",
      );
    }

    if (command.name.trim().length > 150) {
      throw new TenantValidationError(
        "Tenant name cannot exceed 150 characters.",
      );
    }

    if (!command.slug?.trim()) {
      throw new TenantValidationError(
        "Tenant slug is required.",
      );
    }

    const normalizedSlug = command.slug.trim().toLowerCase();

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug)) {
      throw new TenantValidationError(
        "Tenant slug must contain lowercase letters, numbers and hyphens only.",
      );
    }

    if (!command.business_category_id?.trim()) {
      throw new TenantValidationError(
        "A business category must be selected.",
      );
    }

    if (!command.created_by_admin_id?.trim()) {
      throw new TenantValidationError(
        "The creating administrator could not be identified.",
      );
    }

    if (
      command.legal_name &&
      command.legal_name.trim().length > 200
    ) {
      throw new TenantValidationError(
        "Legal name cannot exceed 200 characters.",
      );
    }

    if (
      command.timezone &&
      command.timezone.trim().length > 100
    ) {
      throw new TenantValidationError(
        "Timezone cannot exceed 100 characters.",
      );
    }

    if (
      command.locale &&
      command.locale.trim().length > 20
    ) {
      throw new TenantValidationError(
        "Locale cannot exceed 20 characters.",
      );
    }
  }
}