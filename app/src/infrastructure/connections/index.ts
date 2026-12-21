import "server-only";

import { databaseConnection } from "./database.connection";
import { kafkaConnection } from "./kafka.connection";
import { redisConnection } from "./redis.connection";

/**
 * BIZKAAR - INFRASTRUCTURE CONNECTIONS
 *
 * Public entry point for connection lifecycle management.
 *
 * IMPORTANT:
 * - Importing this module connects to nothing.
 * - brevo.connection.ts is intentionally not exported here (out of scope).
 */

export { databaseConnection } from "./database.connection";
export type {
  DatabaseConnection,
  DatabasePoolStats,
} from "./database.connection";

export { redisConnection } from "./redis.connection";
export type { RedisConnection } from "./redis.connection";

export { kafkaConnection } from "./kafka.connection";
export type {
  KafkaConnection,
  KafkaConnectionStatus,
  KafkaInitializationStatus,
} from "./kafka.connection";

export { ConnectionError } from "./connection.shared";
export type {
  ConnectionHealth,
  ConnectionHealthStatus,
  ConnectionServiceName,
} from "./connection.shared";

/**
 * Explicitly initializes all connections in parallel.
 * Kafka is skipped (not connected) when disabled.
 *
 * @throws AggregateError listing every failed connection.
 */
export async function initializeConnections(): Promise<void> {
  const results = await Promise.allSettled([
    databaseConnection.initialize(),
    redisConnection.initialize(),
    kafkaConnection.initialize(),
  ]);

  throwIfAnyRejected(results, "Failed to initialize infrastructure connections.");
}

/**
 * Gracefully shuts down all connections. Idempotent.
 * Call on process termination only, never per request.
 *
 * @throws AggregateError listing every failed shutdown.
 */
export async function shutdownConnections(): Promise<void> {
  const results = await Promise.allSettled([
    databaseConnection.shutdown(),
    redisConnection.shutdown(),
    kafkaConnection.shutdown(),
  ]);

  throwIfAnyRejected(results, "Failed to shut down infrastructure connections.");
}

function throwIfAnyRejected(
  results: readonly PromiseSettledResult<unknown>[],
  message: string,
): void {
  const reasons = results
    .filter(
      (result): result is PromiseRejectedResult =>
        result.status === "rejected",
    )
    .map((result) => result.reason as unknown);

  if (reasons.length > 0) {
    throw new AggregateError(reasons, message);
  }
}