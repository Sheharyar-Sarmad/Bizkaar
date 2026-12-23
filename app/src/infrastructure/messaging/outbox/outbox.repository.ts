import "server-only";

import type { PoolClient } from "pg";

import { databaseConnection } from "@/infrastructure/connections/database.connection";

import type {
  EventEnvelope,
  OutboxEventInput,
  OutboxRecord,
  OutboxRepositoryContract,
} from "./outbox.types";

const OUTBOX_LIMITS = {
  BATCH_SIZE: 50,
  MAX_ATTEMPTS: 10,
  RETRY_DELAY_SECONDS: 30,
  STALE_LOCK_SECONDS: 300,
} as const;

interface OutboxRow {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  event_version: number;
  topic: string;
  payload: unknown;
  correlation_id: string;
  occurred_at: Date;
  attempts: number;
}

function mapRow(row: OutboxRow): OutboxRecord {
  return {
    eventId: row.id,
    aggregateType: row.aggregate_type,
    aggregateId: row.aggregate_id,
    eventType: row.event_type,
    eventVersion: row.event_version,
    topic: row.topic,
    payload: row.payload,
    correlationId: row.correlation_id,
    occurredAt: row.occurred_at.toISOString(),
    attempts: row.attempts,
  };
}

export class OutboxRepository implements OutboxRepositoryContract {
  private get pool() {
    return databaseConnection.getPool();
  }

  public async enqueue<TPayload>(
    client: PoolClient,
    event: OutboxEventInput<TPayload>,
  ): Promise<string> {
    const result = await client.query<{ id: string }>(
      `
        INSERT INTO public.outbox_events (
          aggregate_type,
          aggregate_id,
          event_type,
          event_version,
          topic,
          payload,
          correlation_id,
          status,
          attempts,
          available_at
        )
        VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, 'PENDING', 0, NOW())
        RETURNING id
      `,
      [
        event.aggregateType,
        event.aggregateId,
        event.eventType,
        event.eventVersion,
        event.topic,
        JSON.stringify(event.payload),
        event.correlationId,
      ],
    );

    const id = result.rows[0]?.id;

    if (!id) {
      throw new Error("Failed to enqueue outbox event.");
    }

    return id;
  }

  public async claimBatch(
    limit: number = OUTBOX_LIMITS.BATCH_SIZE,
  ): Promise<OutboxRecord[]> {
    const safeLimit = Math.max(1, Math.min(limit, 200));

    const result = await this.pool.query<OutboxRow>(
      `
        WITH candidates AS (
          SELECT id
          FROM public.outbox_events
          WHERE (
              status = 'PENDING'
              AND available_at <= NOW()
            )
            OR (
              status = 'PROCESSING'
              AND (
                locked_at IS NULL
                OR locked_at < NOW() - ($2 * INTERVAL '1 second')
              )
            )
          ORDER BY created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT $1
        )
        UPDATE public.outbox_events AS event
        SET
          status = 'PROCESSING',
          attempts = event.attempts + 1,
          locked_at = NOW(),
          updated_at = NOW()
        FROM candidates
        WHERE event.id = candidates.id
        RETURNING
          event.id,
          event.aggregate_type,
          event.aggregate_id,
          event.event_type,
          event.event_version,
          event.topic,
          event.payload,
          event.correlation_id,
          event.occurred_at,
          event.attempts
      `,
      [safeLimit, OUTBOX_LIMITS.STALE_LOCK_SECONDS],
    );

    return result.rows.map(mapRow);
  }

  public async markPublished(id: string): Promise<void> {
    await this.pool.query(
      `
        UPDATE public.outbox_events
        SET
          status = 'PUBLISHED',
          published_at = NOW(),
          locked_at = NULL,
          last_error = NULL,
          updated_at = NOW()
        WHERE id = $1
          AND status = 'PROCESSING'
      `,
      [id],
    );
  }

  public async scheduleRetry(id: string, reason: string): Promise<void> {
    await this.pool.query(
      `
        UPDATE public.outbox_events
        SET
          status = CASE
            WHEN attempts >= $2 THEN 'FAILED'
            ELSE 'PENDING'
          END,
          available_at = NOW() + ($3 * INTERVAL '1 second'),
          locked_at = NULL,
          last_error = $4,
          updated_at = NOW()
        WHERE id = $1
          AND status = 'PROCESSING'
      `,
      [
        id,
        OUTBOX_LIMITS.MAX_ATTEMPTS,
        OUTBOX_LIMITS.RETRY_DELAY_SECONDS,
        reason.slice(0, 2000),
      ],
    );
  }

  public async markFailed(id: string, reason: string): Promise<void> {
    await this.pool.query(
      `
        UPDATE public.outbox_events
        SET
          status = 'FAILED',
          locked_at = NULL,
          last_error = $2,
          updated_at = NOW()
        WHERE id = $1
      `,
      [id, reason.slice(0, 2000)],
    );
  }
}
