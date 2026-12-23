
type LogLevel = "info" | "warn" | "error";

interface LogContext {
  readonly service?: string;
  readonly event?: string;
  readonly correlationId?: string;
  readonly eventId?: string;
  readonly [key: string]: unknown;
}

function sanitize(value: unknown): unknown {
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message.slice(0, 500),
    };
  }

  if (typeof value === "string") {
    return value.slice(0, 500);
  }

  return value;
}

function write(
  level: LogLevel,
  event: string,
  context: LogContext = {},
): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...Object.fromEntries(
      Object.entries(context).map(([key, value]) => [
        key,
        sanitize(value),
      ]),
    ),
  };

  const output = JSON.stringify(entry);

  if (level === "error") {
    console.error(output);
  } else if (level === "warn") {
    console.warn(output);
  } else {
    console.info(output);
  }
}

export const logEvent = {
  info(event: string, context?: LogContext): void {
    write("info", event, context);
  },

  warn(event: string, context?: LogContext): void {
    write("warn", event, context);
  },

  error(event: string, context?: LogContext): void {
    write("error", event, context);
  },
};
