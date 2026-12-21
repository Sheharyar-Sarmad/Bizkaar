import "server-only";

/**
 * BIZKAAR - CONNECTION SHARED PRIMITIVES
 *
 * Small helpers shared by the database, Redis and Kafka connection managers.
 *
 * IMPORTANT:
 * - No connection is created here.
 * - No configuration lives here.
 */

export type ConnectionServiceName = "database" | "redis" | "kafka";

export type ConnectionHealthStatus = "healthy" | "unhealthy" | "disabled";

export interface ConnectionHealth {
  readonly service: ConnectionServiceName;
  readonly status: ConnectionHealthStatus;
  /** Round-trip time of the probe in milliseconds, or null if no probe ran. */
  readonly latencyMs: number | null;
  /** Sanitized failure description. Never contains credentials. */
  readonly error?: string;
}

/**
 * Structured error thrown by all connection managers.
 */
export class ConnectionError extends Error {
  public readonly service: ConnectionServiceName;
  public readonly code: string;

  public constructor(
    service: ConnectionServiceName,
    code: string,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "ConnectionError";
    this.service = service;
    this.code = code;
  }
}

/**
 * Produces a log-safe message from an unknown error.
 * Redacts `user:password@` segments that may appear in URLs.
 */
export function toSafeMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Unknown error";

  return raw
    .replace(/\/\/[^/\s:@]+:[^/\s@]*@/g, "//***:***@")
    .slice(0, 300);
}

/**
 * Rejects with the error from `onTimeout` if `promise` does not settle in time.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout: () => Error,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(onTimeout()), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Milliseconds elapsed since `startedAt` (from performance.now()).
 */
export function elapsedMs(startedAt: number): number {
  return Math.round(performance.now() - startedAt);
}