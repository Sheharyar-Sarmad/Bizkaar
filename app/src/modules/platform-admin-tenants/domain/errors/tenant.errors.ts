export abstract class TenantDomainError extends Error {
  protected constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;

    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class TenantNotFoundError extends TenantDomainError {
  constructor() {
    super("The requested tenant was not found.", "TENANT_NOT_FOUND");
  }
}

export class TenantConflictError extends TenantDomainError {
  constructor(message: string) {
    super(message, "TENANT_CONFLICT");
  }
}

export class TenantValidationError extends TenantDomainError {
  constructor(message: string) {
    super(message, "TENANT_VALIDATION_ERROR");
  }
}

export class TenantBusinessCategoryNotFoundError extends TenantDomainError {
  constructor() {
    super(
      "The selected business category does not exist or is unavailable.",
      "TENANT_BUSINESS_CATEGORY_NOT_FOUND",
    );
  }
}