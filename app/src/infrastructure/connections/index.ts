import "server-only";

import { databaseConnection } from "./database.connection";
import { kafkaConnection } from "./kafka.connection";
import { redisConnection } from "./redis.connection";

export { databaseConnection } from "./database.connection";

export type {
  DatabaseConnection,
  DatabasePoolStats,
} from "./database.connection";

export { redisConnection } from "./redis.connection";

export type {
  RedisConnection,
} from "./redis.connection";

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
 * Initializes infrastructure connections concurrently.
 *
 * Kafka initialization is skipped when disabled.
 */
export async function initializeConnections(): Promise<void> {
  const results = await Promise.allSettled([
    databaseConnection.initialize(),
    redisConnection.initialize(),
    kafkaConnection.initialize(),
  ]);

  throwIfAnyRejected(
    results,
    "Failed to initialize infrastructure connections.",
  );
}

/**
 * Shuts down infrastructure connections concurrently.
 *
 * Safe to call repeatedly.
 */
export async function shutdownConnections(): Promise<void> {
  const results = await Promise.allSettled([
    databaseConnection.shutdown(),
    redisConnection.shutdown(),
    kafkaConnection.shutdown(),
  ]);

  throwIfAnyRejected(
    results,
    "Failed to shut down infrastructure connections.",
  );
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
    .map((result) => result.reason);

  if (reasons.length > 0) {
    throw new AggregateError(
      reasons,
      message,
    );
  }
}