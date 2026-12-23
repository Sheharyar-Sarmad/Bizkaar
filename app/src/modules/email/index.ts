
import "server-only";

import { randomUUID } from "node:crypto";

import { env } from "@/config/env";

import {
  databaseConnection,
  kafkaConnection,
} from "@/infrastructure/connections";

import { EventConsumerRunner } from "@/infrastructure/messaging/consumer-runner";

import type { OutboxEventInput } from "@/infrastructure/messaging/outbox";

import { EmailEventHandler } from "./application/handle-email-event";
import { SendEmailService } from "./application/send.email";

import {
  EMAIL_AGGREGATE_TYPE,
  EMAIL_EVENT_VERSION,
  EMAIL_EVENTS,
  EMAIL_TOPICS,
  EMAIL_STATUSES,
  EMAIL_TEMPLATES,
} from "./domain/email.constants";

import {
  emailSendRequestedPayloadSchema,
  type EmailSendRequestedPayload,
} from "./domain/email.types";

import { BrevoEmailProvider } from "./infrastructure/brevo/brevo.email.provider";

import { EmailConsumer } from "./infrastructure/kafka/email.consumer";

import { EmailDeliveryRepository } from "./infrastructure/persistence/email-delivery.repository";

import { BrevoWebhookService } from "./infrastructure/webhooks/brevo-webhook.service";

/**
 * BIZKAAR - CENTRALIZED EMAIL MODULE
 *
 * Composition root.
 *
 * Responsibilities:
 * - Wire email application services.
 * - Wire infrastructure adapters.
 * - Expose the email Kafka consumer.
 * - Expose the Brevo webhook service.
 * - Provide a shared event builder for other Bizkaar modules.
 *
 * IMPORTANT:
 * - Does not initialize infrastructure at import time.
 * - Reuses existing PostgreSQL and Kafka connections.
 * - Does not create another outbox implementation.
 * - Other modules must not communicate directly with Brevo.
 */

// -----------------------------------------------------------------------------
// Persistence
// -----------------------------------------------------------------------------

const emailDeliveryRepository = new EmailDeliveryRepository();
// -----------------------------------------------------------------------------
// Provider
// -----------------------------------------------------------------------------

const emailProvider = new BrevoEmailProvider();

// -----------------------------------------------------------------------------
// Application services
// -----------------------------------------------------------------------------

export const sendEmailService = new SendEmailService(
  emailProvider,
  emailDeliveryRepository,
);

export const emailEventHandler = new EmailEventHandler(
  sendEmailService,
  env.appUrl,
);

// -----------------------------------------------------------------------------
// Kafka consumer
// -----------------------------------------------------------------------------

export const emailConsumer = new EmailConsumer(
  new EventConsumerRunner(kafkaConnection),
  emailEventHandler,
);

// -----------------------------------------------------------------------------
// Brevo webhook
// -----------------------------------------------------------------------------

export const brevoWebhookService = new BrevoWebhookService(
  emailDeliveryRepository,
  env.brevoWebhookBearerToken,
);

// -----------------------------------------------------------------------------
// Shared transactional outbox event builder
// -----------------------------------------------------------------------------

/**
 * Builds an EMAIL_SEND_REQUESTED event.
 *
 * The caller must enqueue the returned event using the existing
 * shared OutboxPublisher inside its business database transaction.
 *
 * Do not publish directly to Kafka from business modules.
 */
export function buildEmailSendRequestedEvent(
  request: EmailSendRequestedPayload,
  correlationId: string,
): OutboxEventInput<EmailSendRequestedPayload> {
  return {
    aggregateType: EMAIL_AGGREGATE_TYPE,
    aggregateId: randomUUID(),
    eventType: EMAIL_EVENTS.EMAIL_SEND_REQUESTED,
    eventVersion: EMAIL_EVENT_VERSION,
    topic: EMAIL_TOPICS.EMAIL_REQUESTS,
    payload: emailSendRequestedPayloadSchema.parse(request),
    correlationId,
  };
}

// -----------------------------------------------------------------------------
// Public domain exports
// -----------------------------------------------------------------------------

export {
  EMAIL_EVENTS,
  EMAIL_STATUSES,
  EMAIL_TEMPLATES,
  EMAIL_TOPICS,
};

export type {
  EmailDeliveryStatus,
  EmailSendRequestedPayload,
  EmailRecipient,
  EmailContent,
  EmailTemplateIdentifier,
  EmailSendOutcome,
} from "./domain/email.types";
