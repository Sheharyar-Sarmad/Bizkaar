import {
  TenantValidationError,
} from "../../domain/errors/tenant.errors";

import type {
  TenantListResult,
} from "../../domain/types/tenant.types";

import {
  normalizeTenantListQuery,
} from "../dto/tenant-list-query.dto";

import type {
  TenantListQueryDto,
} from "../dto/tenant-list-query.dto";

import type {
  TenantRepositoryPort,
} from "../ports/tenant.repository.port";

export class ListTenantsUseCase {
  constructor(
    private readonly tenantRepository: TenantRepositoryPort,
  ) {}

  public async execute(
    query: TenantListQueryDto,
  ): Promise<TenantListResult> {
    if (
      query.accountStatus &&
      !["PENDING", "ACTIVE", "SUSPENDED", "CLOSED"].includes(
        query.accountStatus,
      )
    ) {
      throw new TenantValidationError(
        "Invalid tenant account status.",
      );
    }

    if (
      query.businessCategoryId !== undefined &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        query.businessCategoryId,
      )
    ) {
      throw new TenantValidationError(
        "Invalid business category ID.",
      );
    }

    if (
      query.search &&
      query.search.trim().length > 150
    ) {
      throw new TenantValidationError(
        "Search query cannot exceed 150 characters.",
      );
    }

    const normalizedQuery = normalizeTenantListQuery(query);

    return this.tenantRepository.list(normalizedQuery);
  }
}