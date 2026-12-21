import "server-only";

import type { Consumer, Kafka, Producer } from "kafkajs";

import { kafkaConfig } from "@/config/kafka.config";

import {
  ConnectionError,
  elapsedMs,
  toSafeMessage,
  withTimeout,
  type ConnectionHealth,
} from "./connection.shared";

/**
 * BIZKAAR - KAFKA CONNECTION
 *
 * Lifecycle management for the shared KafkaJS producer and consumer.
 *
 * Responsibilities:
 * - Respect KAFKA_ENABLED: when disabled, nothing ever connects.
 * - Create at most one producer and one consumer, connected explicitly.
 * - Clean up half-open instances when a connection attempt fails.
 * - Provide status and broker health checks.
 * - Provide an idempotent graceful shutdown.
 *
 * IMPORTANT:
 * - Does NOT create a Kafka client. It is owned by KafkaConfig.
 * - Nothing connects at import time.
 * - initialize() connects the producer only. Consumers belong to worker
 *   processes: call connectConsumer() explicitly there, then subscribe/run.
 */

const HEALTH_CHECK_TIMEOUT_MS = 5_000;
const CONNECT_TIMEOUT_MS = 15_000;

export type KafkaInitializationStatus = "disabled" | "connected";

export interface KafkaConnectionStatus {
  readonly enabled: boolean;
  readonly producerConnected: boolean;
  readonly consumerConnected: boolean;
}

export class KafkaConnection {
  private static instance: KafkaConnection | null = null;

  private producer: Producer | null = null;
  private producerConnected = false;
  private producerPending: Promise<Producer> | null = null;

  private consumer: Consumer | null = null;
  private consumerConnected = false;
  private consumerPending: Promise<Consumer> | null = null;

  private shutdownPromise: Promise<void> | null = null;
  private disabledLogged = false;

  private constructor() {}

  public static getInstance(): KafkaConnection {
    if (!KafkaConnection.instance) {
      KafkaConnection.instance = new KafkaConnection();
    }

    return KafkaConnection.instance;
  }

  /**
   * True when KAFKA_ENABLED is set and a client was configured.
   */
  public get isEnabled(): boolean {
    return kafkaConfig.isConfigured;
  }

  public get isShutDown(): boolean {
    return this.shutdownPromise !== null;
  }

  /**
   * Snapshot of local state. Performs no network I/O.
   */
  public get status(): KafkaConnectionStatus {
    return Object.freeze({
      enabled: this.isEnabled,
      producerConnected: this.producerConnected,
      consumerConnected: this.consumerConnected,
    });
  }

  /**
   * Connects the producer. When Kafka is disabled this is a no-op that
   * returns "disabled" and never touches the network.
   *
   * @throws ConnectionError if enabled and the connection fails.
   */
  public async initialize(): Promise<KafkaInitializationStatus> {
    if (!this.isEnabled) {
      if (!this.disabledLogged) {
        this.disabledLogged = true;
        console.info("[Bizkaar Kafka] Kafka is disabled. Skipping connection.");
      }

      return "disabled";
    }

    await this.connectProducer();

    return "connected";
  }

  /**
   * Returns the connected producer, connecting it first if needed.
   * Concurrent callers share one attempt.
   *
   * @throws ConnectionError if Kafka is disabled, shut down, or unreachable.
   */
  public async connectProducer(): Promise<Producer> {
    const client = this.requireClient();

    if (this.producer && this.producerConnected) {
      return this.producer;
    }

    if (!this.producerPending) {
      this.producerPending = this.openProducer(client).finally(() => {
        this.producerPending = null;
      });
    }

    return this.producerPending;
  }

  /**
   * Returns the connected consumer, connecting it first if needed. The caller
   * is responsible for subscribe() and run().
   *
   * @throws ConnectionError if Kafka is disabled, shut down, or unreachable.
   */
  public async connectConsumer(): Promise<Consumer> {
    const client = this.requireClient();

    if (this.consumer && this.consumerConnected) {
      return this.consumer;
    }

    if (!this.consumerPending) {
      this.consumerPending = this.openConsumer(client).finally(() => {
        this.consumerPending = null;
      });
    }

    return this.consumerPending;
  }

  /**
   * Probes the brokers with an admin describeCluster call. Never throws.
   *
   * This opens a short-lived admin session (TLS + SASL) each call, so use it
   * for health endpoints rather than hot paths.
   */
  public async healthCheck(): Promise<ConnectionHealth> {
    if (!this.isEnabled) {
      return {
        service: "kafka",
        status: "disabled",
        latencyMs: null,
      };
    }

    if (this.isShutDown) {
      return {
        service: "kafka",
        status: "unhealthy",
        latencyMs: null,
        error: "Kafka connection has been shut down.",
      };
    }

    const client = kafkaConfig.getClient();

    if (!client) {
      return {
        service: "kafka",
        status: "unhealthy",
        latencyMs: null,
        error: "Kafka client is not available.",
      };
    }

    const startedAt = performance.now();
    const admin = client.admin();

    try {
      await withTimeout(
        admin.connect().then(() => admin.describeCluster()),
        HEALTH_CHECK_TIMEOUT_MS,
        () =>
          new ConnectionError(
            "kafka",
            "KAFKA_HEALTH_CHECK_TIMEOUT",
            "Kafka health check timed out.",
          ),
      );

      return {
        service: "kafka",
        status: "healthy",
        latencyMs: elapsedMs(startedAt),
      };
    } catch (error) {
      return {
        service: "kafka",
        status: "unhealthy",
        latencyMs: elapsedMs(startedAt),
        error: toSafeMessage(error),
      };
    } finally {
      await admin.disconnect().catch((error: unknown) => {
        console.warn(
          "[Bizkaar Kafka] Admin disconnect failed:",
          toSafeMessage(error),
        );
      });
    }
  }

  /**
   * Gracefully disconnects producer and consumer. Idempotent: repeated calls
   * return the same promise. Safe when Kafka is disabled or never connected.
   */
  public shutdown(): Promise<void> {
    if (!this.shutdownPromise) {
      this.shutdownPromise = this.closeAll();
    }

    return this.shutdownPromise;
  }

  private requireClient(): Kafka {
    if (this.isShutDown) {
      throw new ConnectionError(
        "kafka",
        "KAFKA_SHUT_DOWN",
        "Kafka connection has been shut down.",
      );
    }

    const client = kafkaConfig.getClient();

    if (!client) {
      throw new ConnectionError(
        "kafka",
        "KAFKA_DISABLED",
        "Kafka is disabled (KAFKA_ENABLED=false).",
      );
    }

    return client;
  }

  private async openProducer(client: Kafka): Promise<Producer> {
    const producer =
      this.producer ??
      client.producer({ allowAutoTopicCreation: false });

    if (!this.producer) {
      producer.on(producer.events.CONNECT, () => {
        this.producerConnected = true;
      });

      producer.on(producer.events.DISCONNECT, () => {
        this.producerConnected = false;
      });

      this.producer = producer;
    }

    try {
      await withTimeout(
        producer.connect(),
        CONNECT_TIMEOUT_MS,
        () =>
          new ConnectionError(
            "kafka",
            "KAFKA_CONNECT_TIMEOUT",
            "Kafka producer connection timed out.",
          ),
      );

      this.producerConnected = true;

      return producer;
    } catch (error) {
      // Discard the half-open instance so the next attempt starts clean.
      this.producer = null;
      this.producerConnected = false;

      await producer.disconnect().catch((cleanupError: unknown) => {
        console.warn(
          "[Bizkaar Kafka] Producer cleanup failed:",
          toSafeMessage(cleanupError),
        );
      });

      throw this.connectFailure("KAFKA_PRODUCER_CONNECT_FAILED", error);
    }
  }

  private async openConsumer(client: Kafka): Promise<Consumer> {
    const consumer =
      this.consumer ??
      client.consumer({ groupId: kafkaConfig.consumerGroupId });

    if (!this.consumer) {
      consumer.on(consumer.events.CONNECT, () => {
        this.consumerConnected = true;
      });

      consumer.on(consumer.events.DISCONNECT, () => {
        this.consumerConnected = false;
      });

      consumer.on(consumer.events.CRASH, (event) => {
        console.error(
          "[Bizkaar Kafka] Consumer crashed:",
          toSafeMessage(event.payload.error),
        );
      });

      this.consumer = consumer;
    }

    try {
      await withTimeout(
        consumer.connect(),
        CONNECT_TIMEOUT_MS,
        () =>
          new ConnectionError(
            "kafka",
            "KAFKA_CONNECT_TIMEOUT",
            "Kafka consumer connection timed out.",
          ),
      );

      this.consumerConnected = true;

      return consumer;
    } catch (error) {
      this.consumer = null;
      this.consumerConnected = false;

      await consumer.disconnect().catch((cleanupError: unknown) => {
        console.warn(
          "[Bizkaar Kafka] Consumer cleanup failed:",
          toSafeMessage(cleanupError),
        );
      });

      throw this.connectFailure("KAFKA_CONSUMER_CONNECT_FAILED", error);
    }
  }

  private async closeAll(): Promise<void> {
    const producer = this.producer;
    const consumer = this.consumer;

    this.producer = null;
    this.consumer = null;

    const results = await Promise.allSettled([
      producer ? producer.disconnect() : Promise.resolve(),
      consumer ? consumer.disconnect() : Promise.resolve(),
    ]);

    this.producerConnected = false;
    this.consumerConnected = false;

    const failures = results
      .filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      )
      .map((result) => toSafeMessage(result.reason));

    if (failures.length > 0) {
      throw new ConnectionError(
        "kafka",
        "KAFKA_SHUTDOWN_FAILED",
        `Kafka shutdown encountered errors: ${failures.join("; ")}`,
      );
    }

    if (producer || consumer) {
      console.info("[Bizkaar Kafka] Disconnected.");
    }
  }

  private connectFailure(code: string, cause: unknown): ConnectionError {
    if (cause instanceof ConnectionError) {
      return cause;
    }

    return new ConnectionError(
      "kafka",
      code,
      `Kafka connection failed: ${toSafeMessage(cause)}`,
      { cause },
    );
  }
}

export const kafkaConnection = KafkaConnection.getInstance();