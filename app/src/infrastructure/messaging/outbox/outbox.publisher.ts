import "server-only";

import { kafkaConnection } from "@/infrastructure/connections";

import { logEvent } from "../structured-log";

import type { OutboxRecord } from "./outbox.types";

import { OutboxRepository } from "./outbox.repository";

const PUBLISHER_CONFIG = {
  POLL_INTERVAL_MS: 1_000,
  BATCH_SIZE: 50,
} as const;

function toEnvelope(record: OutboxRecord) {
  return {
    eventId: record.eventId,
    aggregateType: record.aggregateType,
    aggregateId: record.aggregateId,
    eventType: record.eventType,
    eventVersion: record.eventVersion,
    correlationId: record.correlationId,
    occurredAt: record.occurredAt,
    payload: record.payload,
  };
}

function safeError(error: unknown): string {
  return error instanceof Error
    ? error.message.slice(0, 1_000)
    : "Unknown outbox publishing error.";
}

export class OutboxPublisher {
  private running = false;

  private loopPromise: Promise<void> | null = null;

  private delayResolver: (() => void) | null = null;

  private delayTimer: ReturnType<typeof setTimeout> | null = null;

  public constructor(
    private readonly repository: OutboxRepository,
  ) {}

  /**
   * Connects the producer before starting the polling loop.
   */
  public async start(): Promise<void> {
    if (this.running) return;

    if (!kafkaConnection.isEnabled) {
      throw new Error(
        "Cannot start outbox publisher: Kafka is disabled.",
      );
    }

    await kafkaConnection.connectProducer();

    this.running = true;

    this.loopPromise = this.runLoop();
  }

  /**
   * Stops polling and wakes an idle publisher immediately.
   */
  public async stop(): Promise<void> {
    if (!this.running && !this.loopPromise) return;

    this.running = false;

    this.wakeDelay();

    await this.loopPromise;

    this.loopPromise = null;
  }

  private async runLoop(): Promise<void> {
    logEvent.info("outbox.publisher.started", {
      service: "outbox-publisher",
    });

    try {
      while (this.running) {
        let records: OutboxRecord[];

        try {
          const producer = await kafkaConnection.connectProducer();

          if (!this.running) break;

          records = await this.repository.claimBatch(
            PUBLISHER_CONFIG.BATCH_SIZE,
          );

          if (!this.running) break;

          if (records.length === 0) {
            await this.delay(PUBLISHER_CONFIG.POLL_INTERVAL_MS);
            continue;
          }

          for (const record of records) {
            if (!this.running) break;

            await this.publishOne(record, producer);
          }
        } catch (error) {
          if (!this.running) break;

          logEvent.error("outbox.claim.failed", {
            service: "outbox-publisher",
            error: safeError(error),
          });

          await this.delay(PUBLISHER_CONFIG.POLL_INTERVAL_MS);
        }
      }
    } finally {
      logEvent.info("outbox.publisher.stopped", {
        service: "outbox-publisher",
      });
    }
  }

  private async publishOne(
    record: OutboxRecord,
    producer: Awaited<
      ReturnType<typeof kafkaConnection.connectProducer>
    >,
  ): Promise<void> {
    try {
      await producer.send({
        topic: record.topic,
        acks: -1,

        messages: [
          {
            key: record.aggregateId,

            value: JSON.stringify(toEnvelope(record)),

            headers: {
              "event-id": record.eventId,
              "correlation-id": record.correlationId,
              "event-type": record.eventType,
            },
          },
        ],
      });

      await this.repository.markPublished(record.eventId);

      logEvent.info("outbox.event.published", {
        service: "outbox-publisher",
        eventId: record.eventId,
        eventType: record.eventType,
        topic: record.topic,
        correlationId: record.correlationId,
      });
    } catch (error) {
      const reason = safeError(error);

      try {
        await this.repository.scheduleRetry(
          record.eventId,
          reason,
        );
      } catch (persistenceError) {
        logEvent.error(
          "outbox.retry_state.persistence_failed",
          {
            service: "outbox-publisher",
            eventId: record.eventId,
            error: safeError(persistenceError),
          },
        );
      }

      logEvent.error("outbox.event.publish_failed", {
        service: "outbox-publisher",
        eventId: record.eventId,
        error: reason,
      });
    }
  }

  private async delay(milliseconds: number): Promise<void> {
    if (!this.running) return;

    await new Promise<void>((resolve) => {
      this.delayResolver = resolve;

      this.delayTimer = setTimeout(() => {
        this.delayTimer = null;
        this.delayResolver = null;
        resolve();
      }, milliseconds);
    });
  }

  private wakeDelay(): void {
    if (this.delayTimer) {
      clearTimeout(this.delayTimer);
      this.delayTimer = null;
    }

    const resolve = this.delayResolver;

    this.delayResolver = null;

    resolve?.();
  }
}