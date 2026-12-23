import "server-only";

/**
 * BIZKAAR - CONNECTION SHARED PRIMITIVES
 *
 * Shared utilities for infrastructure connection managers.
 *
 * Responsibilities:
 * - Common connection types.
 * - Sanitized connection errors.
 * - Safe timeout handling.
 * - Performance measurements.
 *
 * No connections are created here.
 */

export type ConnectionServiceName =
  | "database"
  | "redis"
  | "kafka";

export type ConnectionHealthStatus =
  | "healthy"
  | "unhealthy"
  | "disabled";

export interface ConnectionHealth {
  readonly service: ConnectionServiceName;
  readonly status: ConnectionHealthStatus;
  readonly latencyMs: number | null;
  readonly error?: string;
}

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
 * Sanitizes errors before logging.
 *
 * Never intentionally exposes credentials embedded
 * in connection URLs.
 */
export function toSafeMessage(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Unknown error";

  return raw
    .replace(
      /\/\/[^/\s:@]+:[^/\s@]*@/g,
      "//***:***@",
    )
    .replace(
      /(password|passwd|secret|api[_-]?key)=([^&\s]+)/gi,
      "$1=***",
    )
    .slice(0, 300);
}

/**
 * Executes an operation with a bounded wait time.
 *
 * Important:
 * Promise.race does not cancel the underlying operation.
 * Callers must perform resource cleanup when a timeout occurs.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout: () => Error,
): Promise<T> {
  if (
    !Number.isFinite(timeoutMs) ||
    timeoutMs <= 0
  ) {
    throw new ConnectionError(
      "kafka",
      "INVALID_TIMEOUT",
      "Timeout must be a positive finite number.",
    );
  }

  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(onTimeout());
    }, timeoutMs);
  });

  try {
    return await Promise.race([
      promise,
      timeout,
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/**
 * Calculates elapsed time using a monotonic clock.
 */
export function elapsedMs(startedAt: number): number {
  return Math.max(
    0,
    Math.round(performance.now() - startedAt),
  );
}