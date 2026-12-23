
import "server-only";

import type { PoolClient } from "pg";

import { databaseConnection } from "@/infrastructure/connections";

import { EMAIL_STATUSES } from "../../domain/email.constants";
import type {
  CreateEmailDeliveryInput,
  EmailDeliveryRecord,
  EmailDeliveryStore,
  EmailWebhookStore,
  RecordWebhookEventInput,
  WebhookRecordResult,
} from "../../domain/email.types";

interface DeliveryRow {
  id: string;
  idempotency_key: string;
  event_id: string | null;
  correlation_id: string | null;
  recipient_email: string;
  template_identifier: string;
  provider: string;
  status: EmailDeliveryRecord["status"];
  provider_message_id: string | null;
  attempts: number;
}

function mapDeliveryRow(row: DeliveryRow): EmailDeliveryRecord {
  return {
    id: row.id,
    idempotencyKey: row.idempotency_key,
    eventId: row.event_id,
    correlationId: row.correlation_id,
    recipientEmail: row.recipient_email,
    templateIdentifier: row.template_identifier,
    provider: row.provider,
    status: row.status,
    providerMessageId: row.provider_message_id,
    attempts: Number(row.attempts),
  };
}

const DELIVERY_COLUMNS = `
  id,
  idempotency_key,
  event_id,
  correlation_id,
  recipient_email,
  template_identifier,
  provider,
  status,
  provider_message_id,
  attempts
`;

export class EmailDeliveryRepository
  implements EmailDeliveryStore, EmailWebhookStore
{
  private get pool() {
    return databaseConnection.getPool();
  }

  public async createOrGet(
    input: CreateEmailDeliveryInput,
  ): Promise<EmailDeliveryRecord> {
    const result = await this.pool.query<DeliveryRow>(
      `
        INSERT INTO public.email_delivery_records (
          idempotency_key,
          event_id,
          correlation_id,
          recipient_email,
          template_identifier,
          provider,
          status,
          attempts
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 0)
        ON CONFLICT (idempotency_key)
        DO UPDATE SET
          idempotency_key = EXCLUDED.idempotency_key
        RETURNING ${DELIVERY_COLUMNS}
      `,
      [
        input.idempotencyKey,
        input.eventId ?? null,
        input.correlationId ?? null,
        input.recipientEmail,
        input.templateIdentifier,
        input.provider,
        EMAIL_STATUSES.PENDING,
      ],
    );

    const row = result.rows[0];

    if (!row) {
      throw new Error("Unable to create or retrieve email delivery record.");
    }

    return mapDeliveryRow(row);
  }

  public async findById(
    id: string,
  ): Promise<EmailDeliveryRecord | null> {
    const result = await this.pool.query<DeliveryRow>(
      `
        SELECT ${DELIVERY_COLUMNS}
        FROM public.email_delivery_records
        WHERE id = $1
        LIMIT 1
      `,
      [id],
    );

    return result.rows[0] ? mapDeliveryRow(result.rows[0]) : null;
  }

  /**
   * Claims a delivery atomically.
   *
   * A stale PROCESSING record can be reclaimed after a worker crash.
   * This does not guarantee exactly-once external delivery.
   */
  public async claimForSending(
    id: string,
  ): Promise<EmailDeliveryRecord | null> {
    const result = await this.pool.query<DeliveryRow>(
      `
        UPDATE public.email_delivery_records
        SET
          status = $2,
          attempts = attempts + 1,
          updated_at = NOW()
        WHERE id = $1
          AND (
            status IN ($3, $4)
            OR (
              status = $5
              AND updated_at <
                NOW() - INTERVAL '5 minutes'
            )
          )
        RETURNING ${DELIVERY_COLUMNS}
      `,
      [
        id,
        EMAIL_STATUSES.PROCESSING,
        EMAIL_STATUSES.PENDING,
        EMAIL_STATUSES.UNCERTAIN,
        EMAIL_STATUSES.PROCESSING,
      ],
    );

    return result.rows[0] ? mapDeliveryRow(result.rows[0]) : null;
  }

  public async markAccepted(
    id: string,
    providerMessageId: string,
  ): Promise<void> {
    const result = await this.pool.query(
      `
        UPDATE public.email_delivery_records
        SET
          status = $2,
          provider_message_id = $3,
          accepted_at = NOW(),
          updated_at = NOW(),
          last_error = NULL
        WHERE id = $1
          AND status = $4
      `,
      [
        id,
        EMAIL_STATUSES.ACCEPTED,
        providerMessageId,
        EMAIL_STATUSES.PROCESSING,
      ],
    );

    if (result.rowCount !== 1) {
      throw new Error("Email delivery acceptance could not be persisted.");
    }
  }

  public async markFailed(id: string, reason: string): Promise<void> {
    await this.pool.query(
      `
        UPDATE public.email_delivery_records
        SET
          status = $2,
          failed_at = NOW(),
          last_error = $3,
          updated_at = NOW()
        WHERE id = $1
          AND status = $4
      `,
      [
        id,
        EMAIL_STATUSES.FAILED,
        reason.slice(0, 2000),
        EMAIL_STATUSES.PROCESSING,
      ],
    );
  }

  public async releaseForRetry(
    id: string,
    reason: string,
  ): Promise<void> {
    await this.pool.query(
      `
        UPDATE public.email_delivery_records
        SET
          status = $2,
          last_error = $3,
          updated_at = NOW()
        WHERE id = $1
          AND status = $4
      `,
      [
        id,
        EMAIL_STATUSES.PENDING,
        reason.slice(0, 2000),
        EMAIL_STATUSES.PROCESSING,
      ],
    );
  }

  public async markUncertain(
    id: string,
    reason: string,
  ): Promise<void> {
    await this.pool.query(
      `
        UPDATE public.email_delivery_records
        SET
          status = $2,
          last_error = $3,
          updated_at = NOW()
        WHERE id = $1
          AND status = $4
      `,
      [
        id,
        EMAIL_STATUSES.UNCERTAIN,
        reason.slice(0, 2000),
        EMAIL_STATUSES.PROCESSING,
      ],
    );
  }

  /**
   * Records a webhook and applies its delivery state in one transaction.
   * Duplicate webhook keys are ignored.
   */
  public async recordWebhookEvent(
    input: RecordWebhookEventInput,
  ): Promise<WebhookRecordResult> {
    const client = await this.pool.connect();

    try {
      await client.query("BEGIN");

      const delivery = await this.findDeliveryForWebhook(client, input);

      const inserted = await client.query<{ id: string }>(
        `
          INSERT INTO public.email_delivery_events (
            email_delivery_id,
            dedupe_key,
            provider_event,
            mapped_status,
            provider_message_id,
            occurred_at,
            reason
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (dedupe_key) DO NOTHING
          RETURNING id
        `,
        [
          delivery?.id ?? null,
          input.dedupeKey,
          input.providerEvent,
          input.mappedStatus,
          input.providerMessageId,
          input.occurredAt,
          input.reason?.slice(0, 2000) ?? null,
        ],
      );

      if (inserted.rows.length === 0) {
        await client.query("COMMIT");
        return "duplicate";
      }

      if (!delivery) {
        await client.query("COMMIT");
        return "unmatched";
      }

      /*
       * DELIVERED is terminal for delivery reporting.
       * A late bounce/error event must not overwrite it.
       */
      await client.query(
        `
          UPDATE public.email_delivery_records
          SET
            status = CASE
              WHEN status = $2 THEN status
              ELSE $3
            END,
            delivered_at = CASE
              WHEN $3 = $4 THEN COALESCE(delivered_at, $5, NOW())
              ELSE delivered_at
            END,
            failed_at = CASE
              WHEN $3 IN ($6, $7) THEN COALESCE(failed_at, $5, NOW())
              ELSE failed_at
            END,
            last_error = CASE
              WHEN $3 IN ($6, $7) THEN $8
              WHEN $3 = $4 THEN NULL
              ELSE last_error
            END,
            updated_at = NOW()
          WHERE id = $1
        `,
        [
          delivery.id,
          EMAIL_STATUSES.DELIVERED,
          input.mappedStatus,
          EMAIL_STATUSES.DELIVERED,
          input.occurredAt,
          EMAIL_STATUSES.BOUNCED,
          EMAIL_STATUSES.FAILED,
          input.reason?.slice(0, 2000) ?? null,
        ],
      );

      await client.query("COMMIT");

      return "applied";
    } catch (error) {
      await this.safeRollback(client);
      throw error;
    } finally {
      client.release();
    }
  }

  private async findDeliveryForWebhook(
    client: PoolClient,
    input: RecordWebhookEventInput,
  ): Promise<{ id: string } | null> {
    if (input.deliveryRecordId) {
      const byInternalId = await client.query<{ id: string }>(
        `
          SELECT id
          FROM public.email_delivery_records
          WHERE id = $1
          LIMIT 1
          FOR UPDATE
        `,
        [input.deliveryRecordId],
      );

      if (byInternalId.rows[0]) {
        return byInternalId.rows[0];
      }
    }

    if (input.providerMessageId) {
      const byProviderId = await client.query<{ id: string }>(
        `
          SELECT id
          FROM public.email_delivery_records
          WHERE provider_message_id = $1
          LIMIT 1
          FOR UPDATE
        `,
        [input.providerMessageId],
      );

      if (byProviderId.rows[0]) {
        return byProviderId.rows[0];
      }
    }

    return null;
  }

  private async safeRollback(client: PoolClient): Promise<void> {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Preserve the original transaction error.
    }
  }
}
