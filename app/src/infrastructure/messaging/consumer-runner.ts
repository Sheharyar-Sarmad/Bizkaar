
import "server-only";

import type {
  Consumer,
  EachMessagePayload,
} from "kafkajs";

import type { ZodType } from "zod";

import { kafkaConnection } from "@/infrastructure/connections";

import { logEvent } from "./structured-log";

import type {
  EventEnvelope,
} from "./outbox/outbox.types";

/* ============================================================
   TYPES
============================================================ */

export interface EventRoute<TPayload = unknown> {
  readonly eventType: string;
  readonly supportedVersions: readonly number[];
  readonly payloadSchema: ZodType<TPayload>;

  handle(
    event: EventEnvelope<TPayload>,
  ): Promise<unknown>;
}

export interface ConsumerRunnerOptions {
  readonly name: string;
  readonly groupId: string;
  readonly topics: readonly string[];
  readonly dlqTopic: string;
  readonly routes: readonly EventRoute[];
}

interface DeadLetterPayload {
  readonly sourceTopic: string;
  readonly sourcePartition: number;
  readonly sourceOffset: string;
  readonly reason: string;
  readonly original: unknown;
  readonly failedAt: string;
  readonly consumer: string;
}

/* ============================================================
   CONSTANTS
============================================================ */

const CONSUMER_LIMITS = {
  MAX_REASON_LENGTH: 1_000,
  MAX_TOPICS: 20,
} as const;

/* ============================================================
   HELPERS
============================================================ */

/**
 * Increment a Kafka offset without BigInt.
 *
 * Kafka offsets are decimal strings. Keeping them as strings
 * avoids precision loss and supports TypeScript targets below ES2020.
 */
function incrementOffset(offset: string): string {
  if (!/^\d+$/.test(offset)) {
    throw new Error("Invalid Kafka offset.");
  }

  const digits = offset.split("");

  for (let index = digits.length - 1; index >= 0; index--) {
    const digit = Number(digits[index]);

    if (digit < 9) {
      digits[index] = String(digit + 1);
      return digits.join("");
    }

    digits[index] = "0";
  }

  return `1${digits.join("")}`;
}

/**
 * Converts an unknown error into a bounded log-safe message.
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.slice(0, CONSUMER_LIMITS.MAX_REASON_LENGTH);
  }

  return "Unknown Kafka consumer processing error.";
}


const GROUP_JOIN_TIMEOUT_MS = 15_000;

interface GroupJoinWaiter {
  promise: Promise<void>;
  reject: (error: unknown) => void;
}

function createGroupJoinWaiter(consumer: Consumer): GroupJoinWaiter {
  let rejectPromise: (error: unknown) => void = () => undefined;
  let timeout: ReturnType<typeof setTimeout>;

  const promise = new Promise<void>((resolve, reject) => {
    rejectPromise = reject;
    timeout = setTimeout(() => {
      reject(
        new Error(
          `Kafka consumer group join timed out after ${GROUP_JOIN_TIMEOUT_MS}ms.`,
        ),
      );
    }, GROUP_JOIN_TIMEOUT_MS);

    consumer.on(consumer.events.GROUP_JOIN, () => {
      clearTimeout(timeout);
      resolve();
    });

    consumer.on(consumer.events.CRASH, (event) => {
      if (!event.payload.restart) {
        clearTimeout(timeout);
        reject(event.payload.error);
      }
    });
  });

  return {
    promise,
    reject: (error) => {
      clearTimeout(timeout);
      rejectPromise(error);
    },
  };
}

/**
 * Validates the event envelope before routing.
 */
function parseEnvelope(value: Buffer): EventEnvelope {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value.toString("utf8"));
  } catch {
    throw new Error("Kafka message contains invalid JSON.");
  }

  if (
    parsed === null ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error("Kafka event must be a JSON object.");
  }

  const event = parsed as Record<string, unknown>;

  if (
    typeof event.eventId !== "string" ||
    !event.eventId.trim() ||

    typeof event.eventType !== "string" ||
    !event.eventType.trim() ||

    typeof event.eventVersion !== "number" ||
    !Number.isInteger(event.eventVersion) ||
    event.eventVersion < 1 ||

    typeof event.aggregateType !== "string" ||
    !event.aggregateType.trim() ||

    typeof event.aggregateId !== "string" ||
    !event.aggregateId.trim() ||

    typeof event.correlationId !== "string" ||
    !event.correlationId.trim() ||

    typeof event.occurredAt !== "string" ||
    Number.isNaN(Date.parse(event.occurredAt)) ||

    !Object.prototype.hasOwnProperty.call(event, "payload")
  ) {
    throw new Error("Kafka event envelope is invalid.");
  }

  return event as unknown as EventEnvelope;
}

/**
 * Validates worker configuration before connecting.
 */
function validateOptions(options: ConsumerRunnerOptions): void {
  if (!options.name.trim()) {
    throw new Error("Consumer name cannot be empty.");
  }

  if (!options.groupId.trim()) {
    throw new Error("Consumer group ID cannot be empty.");
  }

  if (!options.dlqTopic.trim()) {
    throw new Error("Dead-letter topic cannot be empty.");
  }

  if (
    options.topics.length === 0 ||
    options.topics.length > CONSUMER_LIMITS.MAX_TOPICS
  ) {
    throw new Error("Invalid Kafka consumer topic configuration.");
  }

  if (options.topics.some((topic) => !topic.trim())) {
    throw new Error("Kafka topic names cannot be empty.");
  }

  if (options.topics.includes(options.dlqTopic)) {
    throw new Error("Consumer cannot subscribe to its own DLQ topic.");
  }

  if (options.routes.length === 0) {
    throw new Error("At least one event route is required.");
  }

  const eventTypes = options.routes.map((route) => route.eventType);

  if (new Set(eventTypes).size !== eventTypes.length) {
    throw new Error("Duplicate event route definitions detected.");
  }

  for (const route of options.routes) {
    if (
      !route.eventType.trim() ||
      route.supportedVersions.length === 0
    ) {
      throw new Error("Invalid event route configuration.");
    }
  }
}

/* ============================================================
   ROUTE FACTORY
============================================================ */

function isPermanentError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "retryable" in error &&
    error.retryable === false
  );
}

export function defineRoute<TPayload>(
  route: EventRoute<TPayload>,
): EventRoute<TPayload> {
  return route;
}

/* ============================================================
   EVENT CONSUMER RUNNER
============================================================ */

export class EventConsumerRunner {
  private consumer: Consumer | null = null;

  private started = false;
  private stopping = false;

  public constructor(
    private readonly connection: typeof kafkaConnection,
  ) {}

  /**
   * Starts the Kafka consumer.
   *
   * Each consumer must use its own dedicated group ID.
   */
  public async start(
    options: ConsumerRunnerOptions,
  ): Promise<void> {
    if (this.started || this.stopping) {
      throw new Error(
        `Consumer ${options.name} is already started or stopping.`,
      );
    }

    validateOptions(options);

    if (!this.connection.isEnabled) {
      throw new Error(
        `Cannot start ${options.name}: Kafka is disabled.`,
      );
    }

    const startedAt = Date.now();
    let consumer: Consumer | null = null;

    try {
      logEvent.info("kafka.consumer.connecting", {
        service: options.name,
        groupId: options.groupId,
      });

      consumer = await this.connection.connectConsumer(options.groupId);
      this.consumer = consumer;

      logEvent.info("kafka.consumer.connected", {
        service: options.name,
        durationMs: Date.now() - startedAt,
      });

      consumer.on(consumer.events.CRASH, (event) => {
        logEvent.error("kafka.consumer.crashed", {
          service: options.name,
          groupId: options.groupId,
          error: getErrorMessage(event.payload.error),
          restart: event.payload.restart,
        });

        if (!event.payload.restart) {
          process.exitCode = 1;
          process.emit("SIGTERM", "SIGTERM");
        }
      });

      await consumer.subscribe({
        topics: [...new Set(options.topics)],
        fromBeginning: true,
      });

      logEvent.info("kafka.consumer.subscribed", {
        service: options.name,
        topics: options.topics,
        durationMs: Date.now() - startedAt,
      });

      const groupJoin = createGroupJoinWaiter(consumer);

      const runPromise = consumer.run({
        autoCommit: false,
        eachMessage: async (message) => {
          await this.processMessage(
            consumer as Consumer,
            message,
            options,
          );
        },
      });

      void runPromise.catch((error) => {
        groupJoin.reject(error);
      });

      await groupJoin.promise;

      this.started = true;

      logEvent.info("kafka.consumer.started", {
        service: options.name,
        groupId: options.groupId,
        topics: options.topics,
        durationMs: Date.now() - startedAt,
      });
    } catch (error) {
      this.started = false;

      logEvent.error("kafka.consumer.start_failed", {
        service: options.name,
        groupId: options.groupId,
        durationMs: Date.now() - startedAt,
        error: getErrorMessage(error),
      });

      if (consumer) {
        await consumer.stop().catch(() => undefined);
      }

      this.consumer = null;
      throw error;
    }
  }

  /**
   * Gracefully stops the consumer.
   */
  public async stop(): Promise<void> {
    if (!this.consumer || this.stopping) {
      return;
    }

    this.stopping = true;

    const consumer = this.consumer;

    try {
      await consumer.stop();

      logEvent.info("kafka.consumer.stopped");
    } finally {
      this.consumer = null;
      this.started = false;
      this.stopping = false;
    }
  }

  /* ============================================================
     MESSAGE PROCESSING
  ============================================================ */

  private async handleWithRetry(
    message: EachMessagePayload,
    options: ConsumerRunnerOptions,
    event: EventEnvelope,
    handle: () => Promise<unknown>,
  ): Promise<void> {
    let delayMs = 1_000;

    for (;;) {
      const heartbeat = setInterval(() => {
        void message.heartbeat().catch(() => undefined);
      }, 3_000);

      try {
        await handle();
        return;
      } catch (error) {
        if (isPermanentError(error) || this.stopping) {
          throw error;
        }

        logEvent.warn("kafka.event.retry_scheduled", {
          service: options.name,
          eventId: event.eventId,
          correlationId: event.correlationId,
          delayMs,
          error: getErrorMessage(error),
        });
      } finally {
        clearInterval(heartbeat);
      }

      for (let waited = 0; waited < delayMs; waited += 1_000) {
        await new Promise<void>((resolve) => setTimeout(resolve, 1_000));

        if (this.stopping) {
          throw new Error("Consumer stopped before the event was processed.");
        }

        await message.heartbeat();
      }

      delayMs = Math.min(delayMs * 2, 30_000);
    }
  }

  private async processMessage(
    consumer: Consumer,
    message: EachMessagePayload,
    options: ConsumerRunnerOptions,
  ): Promise<void> {
    const raw = message.message.value;

    /*
     * Invalid messages are dead-lettered.
     * The offset is committed only after the DLQ write succeeds.
     */
    if (!raw) {
      await this.deadLetterAndCommit(
        consumer,
        message,
        options,
        "Kafka message has an empty value.",
      );

      return;
    }

    let event: EventEnvelope;

    try {
      event = parseEnvelope(raw);
    } catch (error) {
      await this.deadLetterAndCommit(
        consumer,
        message,
        options,
        getErrorMessage(error),
      );

      return;
    }

    const route = options.routes.find(
      (candidate) => candidate.eventType === event.eventType,
    );

    if (!route) {
      await this.deadLetterAndCommit(
        consumer,
        message,
        options,
        `Unsupported event type: ${event.eventType}`,
        event,
      );

      return;
    }

    if (!route.supportedVersions.includes(event.eventVersion)) {
      await this.deadLetterAndCommit(
        consumer,
        message,
        options,
        `Unsupported event version: ${event.eventVersion}`,
        event,
      );

      return;
    }

    const validated = route.payloadSchema.safeParse(event.payload);

    if (!validated.success) {
      await this.deadLetterAndCommit(
        consumer,
        message,
        options,
        "Event payload validation failed.",
        {
          event,
          validationIssues: validated.error.issues,
        },
      );

      return;
    }

    /*
     * Business handler failures are deliberately propagated.
     *
     * The offset must NOT be committed when durable business
     * processing fails. Kafka can redeliver the event.
     *
     * Handlers must be idempotent using eventId.
     */
    try {
      await this.handleWithRetry(message, options, event, () =>
        route.handle({
          ...event,
          payload: validated.data,
        }),
      );
    } catch (error) {
      if (!isPermanentError(error)) {
        throw error;
      }

      await this.deadLetterAndCommit(
        consumer,
        message,
        options,
        getErrorMessage(error),
        event,
      );

      return;
    }

    await this.commit(consumer, message);

    logEvent.info("kafka.event.processed", {
      service: options.name,
      eventId: event.eventId,
      eventType: event.eventType,
      correlationId: event.correlationId,
      topic: message.topic,
      partition: message.partition,
      offset: message.message.offset,
    });
  }

  /* ============================================================
     DEAD-LETTER HANDLING
  ============================================================ */

  /**
   * Sends an invalid or unsupported event to the DLQ.
   *
   * If the DLQ write fails, the error propagates and the original
   * Kafka offset remains uncommitted.
   */
  private async deadLetterAndCommit(
    consumer: Consumer,
    message: EachMessagePayload,
    options: ConsumerRunnerOptions,
    reason: string,
    original?: unknown,
  ): Promise<void> {
    await this.sendToDeadLetter(
      options,
      message,
      reason,
      original,
    );

    await this.commit(consumer, message);
  }

  private async sendToDeadLetter(
    options: ConsumerRunnerOptions,
    message: EachMessagePayload,
    reason: string,
    original?: unknown,
  ): Promise<void> {
    const producer = await this.connection.connectProducer();

    const deadLetter: DeadLetterPayload = {
      sourceTopic: message.topic,
      sourcePartition: message.partition,
      sourceOffset: message.message.offset,
      reason: reason.slice(0, CONSUMER_LIMITS.MAX_REASON_LENGTH),
      original:
        original ??
        message.message.value?.toString("utf8") ??
        null,
      failedAt: new Date().toISOString(),
      consumer: options.name,
    };

    await producer.send({
      topic: options.dlqTopic,
      acks: -1,

      messages: [
        {
          key: message.message.key?.toString(),

          value: JSON.stringify(deadLetter),

          headers: {
            "source-topic": message.topic,
            "source-partition": String(message.partition),
            "source-offset": message.message.offset,
            "consumer-name": options.name,
          },
        },
      ],
    });

    logEvent.warn("kafka.event.dead_lettered", {
      service: options.name,
      sourceTopic: message.topic,
      sourcePartition: message.partition,
      sourceOffset: message.message.offset,
      dlqTopic: options.dlqTopic,
      reason: deadLetter.reason,
    });
  }

  /* ============================================================
     OFFSET MANAGEMENT
  ============================================================ */

  /**
   * Explicitly commits the next offset.
   *
   * Kafka expects the next offset, not the offset just processed.
   */
  private async commit(
    consumer: Consumer,
    message: EachMessagePayload,
  ): Promise<void> {
    const nextOffset = incrementOffset(
      message.message.offset,
    );

    await consumer.commitOffsets([
      {
        topic: message.topic,
        partition: message.partition,
        offset: nextOffset,
      },
    ]);
  }
}
