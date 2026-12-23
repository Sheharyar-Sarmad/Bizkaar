
export class PlatformAdminError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = "PlatformAdminError";
  }
}

export class PlatformAdminNotFoundError extends PlatformAdminError {
  constructor(resource: string) {
    super(`${resource} was not found.`, "NOT_FOUND");
    this.name = "PlatformAdminNotFoundError";
  }
}

export class PlatformAdminConflictError extends PlatformAdminError {
  constructor(message: string) {
    super(message, "CONFLICT");
    this.name = "PlatformAdminConflictError";
  }
}

export class PlatformAdminValidationError extends PlatformAdminError {
  constructor(message: string) {
    super(message, "VALIDATION_ERROR");
    this.name = "PlatformAdminValidationError";
  }
}
