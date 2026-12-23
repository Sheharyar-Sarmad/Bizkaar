import "server-only";

import type { EventEnvelope } from "@/infrastructure/messaging/outbox";

import {
  EMAIL_EVENTS,
  EMAIL_TEMPLATES,
} from "../domain/email.constants";
import type {
  AdminAccountCreatedEmailPayload,
  EmailSendOutcome,
  EmailSendRequestedPayload,
  SendEmailCommand,
} from "../domain/email.types";

import type { SendEmailService } from "./send.email";

/**
 * BIZKAAR - EMAIL EVENT HANDLER
 *
 * Translates incoming business events into email commands and hands them to
 * SendEmailService. Payloads are already validated by the consumer.
 *
 * Idempotency keys are derived from the event ID, so a redelivered event can
 * never produce a second email.
 */

export class EmailEventHandler {
  public constructor(
    private readonly sendEmail: Pick<SendEmailService, "send">,
    /** Public application URL used in email links. */
    private readonly appUrl: string,
  ) {}

  /** ADMIN_ACCOUNT_CREATED -> administrator welcome email. */
  public handleAdminAccountCreated(
    event: EventEnvelope<AdminAccountCreatedEmailPayload>,
  ): Promise<EmailSendOutcome> {
    const { payload } = event;

    return this.sendEmail.send({
      idempotencyKey: `${EMAIL_EVENTS.ADMIN_ACCOUNT_CREATED}:${event.eventId}:${EMAIL_TEMPLATES.ADMIN_ACCOUNT_CREATED}`,
      correlationId: event.correlationId,
      eventId: event.eventId,
      recipient: { email: payload.email, name: payload.firstName },
      templateIdentifier: EMAIL_TEMPLATES.ADMIN_ACCOUNT_CREATED,
      content: {
        kind: "template",
        template: EMAIL_TEMPLATES.ADMIN_ACCOUNT_CREATED,
        variables: {
          firstName: payload.firstName,
          accountName: payload.accountName,
          appUrl: this.appUrl,
        },
      },
    });
  }

  /** EMAIL_SEND_REQUESTED -> generic email from any Bizkaar module. */
  public handleEmailSendRequested(
    event: EventEnvelope<EmailSendRequestedPayload>,
  ): Promise<EmailSendOutcome> {
    const { payload } = event;

    const command: SendEmailCommand = {
      idempotencyKey:
        payload.idempotencyKey ??
        `${EMAIL_EVENTS.EMAIL_SEND_REQUESTED}:${event.eventId}`,
      correlationId: event.correlationId,
      eventId: event.eventId,
      recipient: payload.recipient,
      templateIdentifier: payload.templateIdentifier,
      content: payload.content,
    };

    return this.sendEmail.send(command);
  }
}