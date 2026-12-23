
import "server-only";

import { brevoConfig } from "@/config/brevo.config";

import {
  EMAIL_PROVIDER_NAME,
  EMAIL_PROVIDER_OUTCOMES,
} from "../../domain/email.constants";

import {
  EmailProviderError,
  type EmailMessage,
  type EmailProvider,
  type EmailProviderFailureOutcome,
  type EmailProviderResult,
} from "../../domain/email.types";

/**
 * Extract HTTP status code from an unknown SDK error.
 */
function getStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const value = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: {
      status?: unknown;
    };
  };

  const candidate =
    value.statusCode ??
    value.status ??
    value.response?.status;

  return typeof candidate === "number"
    ? candidate
    : undefined;
}

/**
 * Return a bounded provider error message.
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.slice(0, 500);
  }

  return "Unknown Brevo provider error.";
}

/**
 * Classify provider failure certainty.
 *
 * NOT_SENT:
 * The request is known not to have been accepted.
 *
 * REJECTED:
 * The provider rejected the request.
 *
 * UNCERTAIN:
 * Acceptance cannot be established safely.
 */
function classifyFailure(
  statusCode: number | undefined,
): EmailProviderFailureOutcome {
  if (statusCode === undefined) {
    return EMAIL_PROVIDER_OUTCOMES.UNCERTAIN;
  }

  // Rate limiting and temporary request conflicts.
  // These are treated as retryable non-acceptance responses.
  if ([401, 402, 403, 425, 429].includes(statusCode)) {
    return EMAIL_PROVIDER_OUTCOMES.NOT_SENT;
  }

  // Definitive client-side rejection.
  if (statusCode >= 400 && statusCode < 500) {
    return EMAIL_PROVIDER_OUTCOMES.REJECTED;
  }

  // Server errors and unknown statuses are potentially ambiguous.
  return EMAIL_PROVIDER_OUTCOMES.UNCERTAIN;
}

/**
 * BIZKAAR - BREVO EMAIL PROVIDER
 *
 * Infrastructure adapter implementing EmailProvider.
 *
 * Uses the existing centralized Brevo configuration.
 * Does not instantiate another Brevo SDK client.
 *
 * Provider acceptance is not equivalent to email delivery.
 */
export class BrevoEmailProvider implements EmailProvider {
  public readonly name = EMAIL_PROVIDER_NAME;

  public async send(
    message: EmailMessage,
  ): Promise<EmailProviderResult> {
    if (!brevoConfig.isConfigured) {
      throw new EmailProviderError(
        "Brevo is not configured.",
        EMAIL_PROVIDER_OUTCOMES.NOT_SENT,
      );
    }

    try {
      const client = brevoConfig.getClient();

      const response =
        await client.transactionalEmails.sendTransacEmail({
          sender: {
            name: brevoConfig.sender.name,
            email: brevoConfig.sender.email,
          },

          to: [
            {
              email: message.recipient.email,
              ...(message.recipient.name
                ? { name: message.recipient.name }
                : {}),
            },
          ],

          subject: message.subject,
          htmlContent: message.htmlContent,
          textContent: message.textContent,

          tags: [...message.tags],

          // Internal delivery correlation for webhook processing.
          headers: {
            "X-Mailin-custom": message.deliveryRecordId,
          },
        });

      const providerMessageId = (
        response as {
          messageId?: unknown;
        }
      ).messageId;

      if (
        typeof providerMessageId !== "string" ||
        providerMessageId.trim().length === 0
      ) {
        throw new EmailProviderError(
          "Brevo returned no message identifier; delivery outcome is uncertain.",
          EMAIL_PROVIDER_OUTCOMES.UNCERTAIN,
        );
      }

      return {
        providerMessageId,
        outcome: EMAIL_PROVIDER_OUTCOMES.ACCEPTED,
      };
    } catch (error) {
      if (error instanceof EmailProviderError) {
        throw error;
      }

      const statusCode = getStatusCode(error);

      throw new EmailProviderError(
        getErrorMessage(error),
        classifyFailure(statusCode),
        statusCode,
        { cause: error },
      );
    }
  }
}
