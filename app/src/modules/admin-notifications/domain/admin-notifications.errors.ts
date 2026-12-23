export class AdminNotificationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = "AdminNotificationError";
  }
}

export class AdminNotificationNotFoundError
  extends AdminNotificationError {
  constructor() {
    super("Notification was not found.", "NOT_FOUND");
    this.name = "AdminNotificationNotFoundError";
  }
}

export class AdminNotificationValidationError
  extends AdminNotificationError {
  constructor(message: string) {
    super(message, "VALIDATION_ERROR");
    this.name = "AdminNotificationValidationError";
  }
}