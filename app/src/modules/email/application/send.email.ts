
import "server-only";

import { logEvent } from "@/infrastructure/messaging/structured-log";

import {
  EMAIL_LIMITS,
  EMAIL_PROVIDER_OUTCOMES,
  EMAIL_STATUSES,
  EMAIL_TEMPLATES,
} from "../domain/email.constants";

import { renderEmailTemplate } from "../domain/email.templates";

import {
  EmailInProgressError,
  EmailProviderError,
  EmailValidationError,
  emailRecipientSchema,
  type EmailDeliveryRecord,
  type EmailDeliveryStatus,
  type EmailDeliveryStore,
  type EmailMessage,
  type EmailProvider,
  type EmailSendOutcome,
  type EmailTemplateIdentifier,
  type SendEmailCommand,
} from "../domain/email.types";

/**
 * BIZKAAR - SEND EMAIL SERVICE
 *
 * Centralized email application service.
 *
 * Responsibilities:
 * - Validate recipient information.
 * - Validate and render registered templates.
 * - Support custom email content.
 * - Enforce idempotency.
 * - Coordinate provider delivery.
 * - Persist delivery outcomes.
 *
 * Delivery semantics:
 * - ACCEPTED: Provider accepted the request.
 * - DELIVERED: Confirmed by provider webhook.
 * - FAILED: Definitive provider rejection.
 * - UNCERTAIN: Provider outcome cannot be established.
 *
 * External email delivery is not exactly-once.
 */

const SETTLED_STATUSES: readonly EmailDeliveryStatus[] = [
  EMAIL_STATUSES.ACCEPTED,
  EMAIL_STATUSES.DELIVERED,
  EMAIL_STATUSES.BOUNCED,
  EMAIL_STATUSES.FAILED,
];

/**
 * Checks whether a string identifies a registered email template.
 */
function isEmailTemplateIdentifier(
  value: string,
): value is EmailTemplateIdentifier {
  return Object.values(EMAIL_TEMPLATES).some(
    (template) => template === value,
  );
}

export class SendEmailService {
  public constructor(
    private readonly provider: EmailProvider,
    private readonly deliveries: EmailDeliveryStore,
  ) {}

  /**
   * Sends an email or returns the existing result
   * associated with the same idempotency key.
   */
  public async send(
    command: SendEmailCommand,
  ): Promise<EmailSendOutcome> {
    const recipient = this.parseRecipient(command);
    const rendered = this.render(command);

    const record = await this.deliveries.createOrGet({
      idempotencyKey: command.idempotencyKey,
      eventId: command.eventId,
      correlationId: command.correlationId,
      recipientEmail: recipient.email,
      templateIdentifier: command.templateIdentifier,
      provider: this.provider.name,
    });

    /*
     * Do not resend emails with an already settled outcome.
     */
    if (SETTLED_STATUSES.includes(record.status)) {
      return this.existing(record);
    }

    /*
     * Stop automatic retries after the configured
     * uncertain-outcome attempt limit.
     */
    if (
      record.status === EMAIL_STATUSES.UNCERTAIN &&
      record.attempts >= EMAIL_LIMITS.MAX_UNCERTAIN_ATTEMPTS
    ) {
      logEvent.error(
        "email.uncertain_reconciliation_required",
        {
          recordId: record.id,
          eventId: command.eventId,
          correlationId: command.correlationId,
          attempts: record.attempts,
        },
      );

      return this.existing(record);
    }

    /*
     * Atomically claim the delivery record.
     */
    const claimed = await this.deliveries.claimForSending(
      record.id,
    );

    if (!claimed) {
      const current = await this.deliveries.findById(
        record.id,
      );

      if (
        current &&
        SETTLED_STATUSES.includes(current.status)
      ) {
        return this.existing(current);
      }

      throw new EmailInProgressError();
    }

    const message: EmailMessage = {
      deliveryRecordId: claimed.id,
      correlationId: command.correlationId,
      recipient,
      subject: rendered.subject,
      htmlContent: rendered.htmlContent,
      textContent: rendered.textContent,
      tags: [command.templateIdentifier],
    };

    try {
      /*
       * Request provider delivery.
       */
      const result = await this.provider.send(message);

      /*
       * Persist provider acceptance.
       *
       * A persistence failure here must not be treated
       * as a provider rejection.
       */
      await this.deliveries.markAccepted(
        claimed.id,
        result.providerMessageId,
      );

      logEvent.info(
        "email.accepted_by_provider",
        {
          recordId: claimed.id,
          eventId: command.eventId,
          templateIdentifier: command.templateIdentifier,
          provider: this.provider.name,
          providerMessageId: result.providerMessageId,
          correlationId: command.correlationId,
        },
      );

      return {
        recordId: claimed.id,
        status: EMAIL_STATUSES.ACCEPTED,
        providerMessageId: result.providerMessageId,
        duplicate: false,
      };
    } catch (error) {
      return this.handleProviderFailure(
        error,
        claimed,
        command,
      );
    }
  }

  /**
   * Handles provider failures according to their certainty.
   */
  private async handleProviderFailure(
    error: unknown,
    record: EmailDeliveryRecord,
    command: SendEmailCommand,
  ): Promise<EmailSendOutcome> {
    /*
     * Database and unexpected application errors must
     * never be classified as provider failures.
     */
    if (!(error instanceof EmailProviderError)) {
      logEvent.error(
        "email.unexpected_processing_failure",
        {
          recordId: record.id,
          eventId: command.eventId,
          correlationId: command.correlationId,
          error:
            error instanceof Error
              ? error.message
              : "Unknown email processing error.",
        },
      );

      throw error;
    }

    const context = {
      recordId: record.id,
      eventId: command.eventId,
      templateIdentifier: command.templateIdentifier,
      provider: this.provider.name,
      statusCode: error.statusCode ?? null,
      attempts: record.attempts,
      correlationId: command.correlationId,
    };

    switch (error.outcome) {
      case EMAIL_PROVIDER_OUTCOMES.REJECTED: {
        await this.deliveries.markFailed(
          record.id,
          error.message,
        );

        logEvent.error(
          "email.permanently_rejected",
          context,
        );

        return {
          recordId: record.id,
          status: EMAIL_STATUSES.FAILED,
          providerMessageId: null,
          duplicate: false,
        };
      }

      case EMAIL_PROVIDER_OUTCOMES.NOT_SENT: {
        await this.deliveries.releaseForRetry(
          record.id,
          error.message,
        );

        logEvent.warn(
          "email.not_sent_retry_scheduled",
          context,
        );

        throw error;
      }

      case EMAIL_PROVIDER_OUTCOMES.UNCERTAIN: {
        await this.deliveries.markUncertain(
          record.id,
          error.message,
        );

        if (
          record.attempts >= EMAIL_LIMITS.MAX_UNCERTAIN_ATTEMPTS
        ) {
          logEvent.error(
            "email.uncertain_retries_exhausted",
            context,
          );

          return {
            recordId: record.id,
            status: EMAIL_STATUSES.UNCERTAIN,
            providerMessageId: null,
            duplicate: false,
          };
        }

        logEvent.warn(
          "email.uncertain_outcome",
          context,
        );

        throw error;
      }

      default: {
        const exhaustiveCheck: never = error.outcome;
        throw new Error(
          `Unsupported provider outcome: ${exhaustiveCheck}`,
        );
      }
    }
  }

  /**
   * Returns an existing result without sending again.
   */
  private existing(
    record: EmailDeliveryRecord,
  ): EmailSendOutcome {
    return {
      recordId: record.id,
      status: record.status,
      providerMessageId: record.providerMessageId,
      duplicate: true,
    };
  }

  /**
   * Validates recipient information.
   */
  private parseRecipient(
    command: SendEmailCommand,
  ) {
    const parsed = emailRecipientSchema.safeParse(
      command.recipient,
    );

    if (!parsed.success) {
      throw new EmailValidationError(
        "Invalid email recipient.",
      );
    }

    return parsed.data;
  }

  /**
   * Renders a registered template or returns custom content.
   */
  private render(
    command: SendEmailCommand,
  ) {
    if (command.content.kind === "template") {
      const template = command.content.template;

      if (!isEmailTemplateIdentifier(template)) {
        throw new EmailValidationError(
          `Unsupported email template: ${template}`,
        );
      }

      return renderEmailTemplate(
        template,
        command.content.variables,
      );
    }

    return command.content;
  }
}
