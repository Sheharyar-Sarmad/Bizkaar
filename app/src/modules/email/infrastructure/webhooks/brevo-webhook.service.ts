
import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";

import {
  constantTimeEquals,
  readBearerToken,
} from "@/lib/api/headers";

import { logEvent } from "@/infrastructure/messaging/structured-log";

import {
  BREVO_WEBHOOK_EVENTS,
  EMAIL_STATUSES,
  WEBHOOK_LIMITS,
} from "../../domain/email.constants";

import type {
  EmailWebhookStore,
  WebhookMappedStatus,
} from "../../domain/email.types";

/**
 * BIZKAAR - BREVO WEBHOOK SERVICE
 *
 * Authenticates and processes transactional email delivery events.
 *
 * Provider acceptance is not delivery confirmation.
 * Delivery state is updated only through verified provider webhooks.
 */

const webhookEventSchema = z
  .object({
    event: z.string().min(1),

    "message-id": z.string().min(1).optional(),

    "X-Mailin-custom": z.string().min(1).optional(),

    ts_event: z.number().optional(),

    ts_epoch: z.number().optional(),

    ts: z.number().optional(),

    reason: z.string().optional(),
  })
  .passthrough();

export const brevoWebhookBodySchema = z.union([
  webhookEventSchema,

  z.array(webhookEventSchema)
    .min(1)
    .max(WEBHOOK_LIMITS.MAX_BATCH_EVENTS),
]);

type WebhookEvent = z.infer<typeof webhookEventSchema>;

export interface WebhookProcessingSummary {
  readonly applied: number;
  readonly recorded: number;
  readonly duplicates: number;
  readonly unmatched: number;
  readonly ignored: number;
}

export class WebhookAuthenticationError extends Error {
  public constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "WebhookAuthenticationError";
  }
}

/**
 * Maps supported Brevo events to internal delivery statuses.
 */
export function mapBrevoEvent(
  event: string,
): WebhookMappedStatus | null {
  switch (event) {
    case BREVO_WEBHOOK_EVENTS.DELIVERED:
      return EMAIL_STATUSES.DELIVERED;

    case BREVO_WEBHOOK_EVENTS.SOFT_BOUNCE:
    case BREVO_WEBHOOK_EVENTS.HARD_BOUNCE:
      return EMAIL_STATUSES.BOUNCED;

    case BREVO_WEBHOOK_EVENTS.INVALID_EMAIL:
    case BREVO_WEBHOOK_EVENTS.INVALID:
    case BREVO_WEBHOOK_EVENTS.BLOCKED:
    case BREVO_WEBHOOK_EVENTS.ERROR:
      return EMAIL_STATUSES.FAILED;

    default:
      return null;
  }
}

/**
 * Converts provider timestamps to JavaScript dates.
 */
function getOccurredAt(event: WebhookEvent): Date | null {
  const milliseconds =
    event.ts_event !== undefined
      ? event.ts_event * 1000
      : event.ts_epoch !== undefined
        ? event.ts_epoch
        : event.ts !== undefined
          ? event.ts * 1000
          : null;

  if (
    milliseconds === null ||
    !Number.isFinite(milliseconds)
  ) {
    return null;
  }

  const date = new Date(milliseconds);

  return Number.isNaN(date.getTime())
    ? null
    : date;
}

/**
 * Generates a deterministic webhook deduplication key.
 */
function createDedupeKey(
  event: WebhookEvent,
  timestamp: Date | null,
): string {
  const value = [
    event.event,
    event["message-id"] ?? "",
    event["X-Mailin-custom"] ?? "",
    timestamp?.getTime() ?? "",
  ].join("|");

  return createHash("sha256")
    .update(value)
    .digest("hex");
}

export class BrevoWebhookService {
  public constructor(
    private readonly store: EmailWebhookStore,
    private readonly bearerToken: string | undefined,
  ) {}

  /**
   * Authenticates the incoming webhook request.
   */
  public authenticate(request: Request): void {
    if (!this.bearerToken) {
      throw new WebhookAuthenticationError(
        503,
        "Webhook authentication is not configured.",
      );
    }

    const supplied = readBearerToken(
      request.headers.get("authorization"),
    );

    if (
      !supplied ||
      !constantTimeEquals(supplied, this.bearerToken)
    ) {
      throw new WebhookAuthenticationError(
        401,
        "Unauthorized.",
      );
    }
  }

  /**
   * Processes validated webhook events.
   */
  public async process(
    body: z.infer<typeof brevoWebhookBodySchema>,
  ): Promise<WebhookProcessingSummary> {
    const events = Array.isArray(body)
      ? body
      : [body];

    let applied = 0;
    let recorded = 0;
    let duplicates = 0;
    let unmatched = 0;
    let ignored = 0;

    for (const event of events) {
      const mappedStatus = mapBrevoEvent(event.event);

      if (!mappedStatus) {
        ignored += 1;
        continue;
      }

      const timestamp = getOccurredAt(event);

      const result =
        await this.store.recordWebhookEvent({
          dedupeKey: createDedupeKey(
            event,
            timestamp,
          ),

          providerEvent: event.event,

          mappedStatus,

          deliveryRecordId:
            event["X-Mailin-custom"] ?? null,

          providerMessageId:
            event["message-id"] ?? null,

          occurredAt: timestamp,

          reason:
            mappedStatus === EMAIL_STATUSES.DELIVERED
              ? null
              : (
                  event.reason?.slice(
                    0,
                    WEBHOOK_LIMITS.MAX_REASON_LENGTH,
                  ) ?? null
                ),
        });

      switch (result) {
        case "applied":
          applied += 1;
          break;

        case "recorded":
          recorded += 1;
          break;

        case "duplicate":
          duplicates += 1;
          break;

        case "unmatched":
          unmatched += 1;
          break;
      }
    }

    logEvent.info(
      "brevo.webhook.processed",
      {
        applied,
        recorded,
        duplicates,
        unmatched,
        ignored,
      },
    );

    if (unmatched > 0) {
      logEvent.warn(
        "brevo.webhook.unmatched",
        { unmatched },
      );
    }

    return {
      applied,
      recorded,
      duplicates,
      unmatched,
      ignored,
    };
  }
}
