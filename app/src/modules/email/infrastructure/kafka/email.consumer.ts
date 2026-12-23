
import "server-only";

import {
  defineRoute,
  type EventConsumerRunner,
} from "../../../../infrastructure/messaging/consumer-runner";

import type { EmailEventHandler } from "../../application/handle-email-event";

import {
  EMAIL_CONSUMER,
  EMAIL_EVENT_VERSION,
  EMAIL_EVENTS,
  EMAIL_TOPICS,
} from "../../domain/email.constants";

import {
  adminAccountCreatedEmailPayloadSchema,
  emailSendRequestedPayloadSchema,
} from "../../domain/email.types";

/**
 * BIZKAAR - EMAIL CONSUMER
 *
 * Dedicated Kafka consumer for email-related business events.
 *
 * Responsibilities:
 * - Consume ADMIN_ACCOUNT_CREATED from domain events.
 * - Consume EMAIL_SEND_REQUESTED from email requests.
 * - Validate event payloads through Zod.
 * - Delegate processing to EmailEventHandler.
 *
 * The shared EventConsumerRunner handles:
 * - Kafka subscriptions.
 * - Event envelope validation.
 * - Payload validation.
 * - Manual offset commits.
 * - Dead-letter routing.
 * - Structured logging.
 *
 * Runs exclusively in a dedicated worker process.
 */
export class EmailConsumer {
  public constructor(
    private readonly runner: Pick<EventConsumerRunner, "start" | "stop">,
    private readonly handler: EmailEventHandler,
  ) {}

  /**
   * Stops consuming before shared connections are closed.
   */
  public async stop(): Promise<void> {
    await this.runner.stop();
  }

  /**
   * Starts the dedicated email consumer.
   */
  public async start(): Promise<void> {
    await this.runner.start({
      name: EMAIL_CONSUMER.NAME,

      groupId: EMAIL_CONSUMER.GROUP_ID,

      topics: [
        EMAIL_TOPICS.DOMAIN_EVENTS,
        EMAIL_TOPICS.EMAIL_REQUESTS,
      ],

      dlqTopic: EMAIL_TOPICS.DEAD_LETTER,

      routes: [
        defineRoute({
          eventType: EMAIL_EVENTS.ADMIN_ACCOUNT_CREATED,

          supportedVersions: [EMAIL_EVENT_VERSION],

          payloadSchema: adminAccountCreatedEmailPayloadSchema,

          handle: async (event) => {
            await this.handler.handleAdminAccountCreated(event);
          },
        }),

        defineRoute({
          eventType: EMAIL_EVENTS.EMAIL_SEND_REQUESTED,

          supportedVersions: [EMAIL_EVENT_VERSION],

          payloadSchema: emailSendRequestedPayloadSchema,

          handle: async (event) => {
            await this.handler.handleEmailSendRequested(event);
          },
        }),
      ],
    });
  }
}
