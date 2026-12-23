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
  private consumerGroupId: string | null = null;

  private shutdownPromise: Promise<void> | null = null;
  private disabledLogged = false;

  private constructor() {}

  public static getInstance(): KafkaConnection {
    if (!KafkaConnection.instance) {
      KafkaConnection.instance = new KafkaConnection();
    }

    return KafkaConnection.instance;
  }

  public get isEnabled(): boolean {
    return kafkaConfig.isConfigured;
  }

  public get isShutDown(): boolean {
    return this.shutdownPromise !== null;
  }

  public get status(): KafkaConnectionStatus {
    return Object.freeze({
      enabled: this.isEnabled,
      producerConnected: this.producerConnected,
      consumerConnected: this.consumerConnected,
    });
  }

  /**
   * Initializes the shared producer.
   */
  public async initialize(): Promise<KafkaInitializationStatus> {
    if (!this.isEnabled) {
      if (!this.disabledLogged) {
        this.disabledLogged = true;

        console.info(
          "[Bizkaar Kafka] Kafka is disabled. Skipping initialization.",
        );
      }

      return "disabled";
    }

    await this.connectProducer();

    return "connected";
  }

  /**
   * Connects or reuses the shared producer.
   *
   * Concurrent callers share the same connection attempt.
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

    const producer = await this.producerPending;

    if (this.isShutDown) {
      throw this.shutdownError();
    }

    return producer;
  }

  /**
   * Connects or reuses the worker consumer.
   *
   * One consumer group is supported per process instance.
   */
  public async connectConsumer(
    groupId: string = kafkaConfig.consumerGroupId,
  ): Promise<Consumer> {
    const normalizedGroupId = groupId.trim();

    if (!normalizedGroupId) {
      throw new ConnectionError(
        "kafka",
        "KAFKA_INVALID_CONSUMER_GROUP",
        "Kafka consumer group ID cannot be empty.",
      );
    }

    const client = this.requireClient();

    if (this.consumerGroupId && this.consumerGroupId !== normalizedGroupId) {
      throw new ConnectionError(
        "kafka",
        "KAFKA_CONSUMER_GROUP_MISMATCH",
        "This process already owns a different Kafka consumer group.",
      );
    }

    if (this.consumer && this.consumerConnected) {
      return this.consumer;
    }

    if (!this.consumerPending) {
      this.consumerGroupId = normalizedGroupId;

      this.consumerPending = this.openConsumer(
        client,
        normalizedGroupId,
      ).finally(() => {
        this.consumerPending = null;
      });
    }

    const consumer = await this.consumerPending;

    if (this.isShutDown) {
      throw this.shutdownError();
    }

    return consumer;
  }

  /**
   * Checks broker connectivity using an independent admin client.
   *
   * This verifies broker communication, not consumer-group health.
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
        error: "Kafka client is unavailable.",
      };
    }

    const startedAt = performance.now();
    const admin = client.admin();

    try {
      await withTimeout(
        admin.connect().then(async () => {
          await admin.describeCluster();
        }),
        HEALTH_CHECK_TIMEOUT_MS,
        () =>
          new ConnectionError(
            "kafka",
            "KAFKA_HEALTH_CHECK_TIMEOUT",
            "Kafka broker health check timed out.",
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
   * Gracefully shuts down all Kafka resources.
   *
   * Waits for in-progress connection attempts before
   * disconnecting resources.
   */
  public shutdown(): Promise<void> {
    if (!this.shutdownPromise) {
      this.shutdownPromise = this.performShutdown();
    }

    return this.shutdownPromise;
  }

  private async performShutdown(): Promise<void> {
    const pendingConnections: Promise<unknown>[] = [];

    if (this.producerPending) {
      pendingConnections.push(this.producerPending);
    }

    if (this.consumerPending) {
      pendingConnections.push(this.consumerPending);
    }

    // Wait for ongoing connection attempts to settle.
    await Promise.allSettled(pendingConnections);

    // Disconnect all established Kafka resources.
    await this.closeAll();
  }

  private requireClient(): Kafka {
    if (this.isShutDown) {
      throw this.shutdownError();
    }

    const client = kafkaConfig.getClient();

    if (!client) {
      throw new ConnectionError(
        "kafka",
        "KAFKA_DISABLED",
        "Kafka is disabled or not configured.",
      );
    }

    return client;
  }

  private shutdownError(): ConnectionError {
    return new ConnectionError(
      "kafka",
      "KAFKA_SHUT_DOWN",
      "Kafka connection has been shut down.",
    );
  }

  private async openProducer(client: Kafka): Promise<Producer> {
    const producer = client.producer({
      allowAutoTopicCreation: false,
    });

    producer.on(producer.events.CONNECT, () => {
      this.producerConnected = true;
    });

    producer.on(producer.events.DISCONNECT, () => {
      this.producerConnected = false;
    });

    this.producer = producer;

    try {
      await withTimeout(
        producer.connect(),
        CONNECT_TIMEOUT_MS,
        () =>
          new ConnectionError(
            "kafka",
            "KAFKA_PRODUCER_CONNECT_TIMEOUT",
            "Kafka producer connection timed out.",
          ),
      );

      this.producerConnected = true;

      return producer;
    } catch (error) {
      if (this.producer === producer) {
        this.producer = null;
      }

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

  private async openConsumer(
    client: Kafka,
    groupId: string,
  ): Promise<Consumer> {
    const consumer = client.consumer({
      groupId,
      allowAutoTopicCreation: false,
    });

    this.consumer = consumer;

    consumer.on(consumer.events.CONNECT, () => {
      this.consumerConnected = true;
    });

    consumer.on(consumer.events.DISCONNECT, () => {
      this.consumerConnected = false;
    });

    consumer.on(consumer.events.CRASH, (event) => {
      this.consumerConnected = false;

      console.error("[Bizkaar Kafka] Consumer crash detected.", {
        error: toSafeMessage(event.payload.error),
        restartRequested: event.payload.restart,
        groupId,
      });
    });

    try {
      await withTimeout(
        consumer.connect(),
        CONNECT_TIMEOUT_MS,
        () =>
          new ConnectionError(
            "kafka",
            "KAFKA_CONSUMER_CONNECT_TIMEOUT",
            "Kafka consumer connection timed out.",
          ),
      );

      this.consumerConnected = true;

      return consumer;
    } catch (error) {
      if (this.consumer === consumer) {
        this.consumer = null;
      }

      this.consumerConnected = false;
      this.consumerGroupId = null;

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
    this.consumerGroupId = null;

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
      console.info("[Bizkaar Kafka] All Kafka connections disconnected.");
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
