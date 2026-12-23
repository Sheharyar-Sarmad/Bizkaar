
import { z } from "zod";

import {
  EMAIL_LIMITS,
  EMAIL_PROVIDER_OUTCOMES,
  EMAIL_STATUSES,
  EMAIL_TEMPLATES,
} from "./email.constants";

/* ============================================================
   RECIPIENT AND CONTENT CONTRACTS
============================================================ */

export const emailRecipientSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(EMAIL_LIMITS.MAX_RECIPIENT_EMAIL_LENGTH),

  name: z
    .string()
    .trim()
    .min(1)
    .max(EMAIL_LIMITS.MAX_RECIPIENT_NAME_LENGTH)
    .optional(),
});

export type EmailRecipient = z.infer<typeof emailRecipientSchema>;

export interface RenderedEmailContent {
  readonly subject: string;
  readonly htmlContent: string;
  readonly textContent: string;
}

export interface CustomEmailContent extends RenderedEmailContent {
  readonly kind: "custom";
}

export interface TemplateEmailContent {
  readonly kind: "template";
  readonly template: string;
  readonly variables: Record<string, string>;
}

export type EmailContent =
  | CustomEmailContent
  | TemplateEmailContent;

export type EmailTemplateIdentifier =
  (typeof EMAIL_TEMPLATES)[keyof typeof EMAIL_TEMPLATES];

/* ============================================================
   APPLICATION COMMAND
============================================================ */

export interface SendEmailCommand {
  readonly idempotencyKey: string;
  readonly eventId: string;
  readonly correlationId: string;
  readonly recipient: EmailRecipient;
  readonly templateIdentifier: EmailTemplateIdentifier | string;
  readonly content: EmailContent;
}

/* ============================================================
   EMAIL PROVIDER CONTRACTS
============================================================ */

export interface EmailMessage extends RenderedEmailContent {
  readonly deliveryRecordId: string;
  readonly correlationId: string;
  readonly recipient: EmailRecipient;
  readonly tags: readonly string[];
}

export interface EmailProviderResult {
  readonly providerMessageId: string;
  readonly outcome: typeof EMAIL_PROVIDER_OUTCOMES.ACCEPTED;
}

/**
 * An email provider must distinguish definitive rejection,
 * definitive non-delivery and uncertain outcomes.
 */
export type EmailProviderOutcome =
  (typeof EMAIL_PROVIDER_OUTCOMES)[keyof typeof EMAIL_PROVIDER_OUTCOMES];

export type EmailProviderFailureOutcome = Exclude<
  EmailProviderOutcome,
  typeof EMAIL_PROVIDER_OUTCOMES.ACCEPTED
>;

export interface EmailProvider {
  readonly name: string;

  send(message: EmailMessage): Promise<EmailProviderResult>;
}

/* ============================================================
   DELIVERY STATUS AND RECORDS
============================================================ */

export type EmailDeliveryStatus =
  (typeof EMAIL_STATUSES)[keyof typeof EMAIL_STATUSES];

export interface EmailDeliveryRecord {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly eventId: string | null;
  readonly correlationId: string | null;
  readonly recipientEmail: string;
  readonly templateIdentifier: string;
  readonly provider: string;
  readonly status: EmailDeliveryStatus;
  readonly providerMessageId: string | null;
  readonly attempts: number;
}

/* ============================================================
   PERSISTENCE CONTRACTS
============================================================ */

export interface CreateEmailDeliveryInput {
  readonly idempotencyKey: string;
  readonly eventId?: string;
  readonly correlationId?: string;
  readonly recipientEmail: string;
  readonly templateIdentifier: string;
  readonly provider: string;
}

export interface EmailDeliveryStore {
  createOrGet(
    input: CreateEmailDeliveryInput,
  ): Promise<EmailDeliveryRecord>;

  findById(
    id: string,
  ): Promise<EmailDeliveryRecord | null>;

  claimForSending(
    id: string,
  ): Promise<EmailDeliveryRecord | null>;

  markAccepted(
    id: string,
    providerMessageId: string,
  ): Promise<void>;

  markFailed(
    id: string,
    reason: string,
  ): Promise<void>;

  releaseForRetry(
    id: string,
    reason: string,
  ): Promise<void>;

  markUncertain(
    id: string,
    reason: string,
  ): Promise<void>;
}

/* ============================================================
   WEBHOOK CONTRACTS
============================================================ */

export type WebhookMappedStatus =
  | typeof EMAIL_STATUSES.DELIVERED
  | typeof EMAIL_STATUSES.BOUNCED
  | typeof EMAIL_STATUSES.FAILED;

export interface RecordWebhookEventInput {
  readonly dedupeKey: string;
  readonly providerEvent: string;
  readonly mappedStatus: WebhookMappedStatus;
  readonly deliveryRecordId: string | null;
  readonly providerMessageId: string | null;
  readonly occurredAt: Date | null;
  readonly reason: string | null;
}

export type WebhookRecordResult =
  | "applied"
  | "recorded"
  | "duplicate"
  | "unmatched";

export interface EmailWebhookStore {
  recordWebhookEvent(
    input: RecordWebhookEventInput,
  ): Promise<WebhookRecordResult>;
}

/* ============================================================
   APPLICATION OUTCOMES
============================================================ */

export interface EmailSendOutcome {
  readonly recordId: string;
  readonly status: EmailDeliveryStatus;
  readonly providerMessageId: string | null;
  readonly duplicate: boolean;
}

/* ============================================================
   DOMAIN ERRORS
============================================================ */

export class EmailValidationError extends Error {
  public readonly retryable = false;

  public constructor(message: string) {
    super(message);
    this.name = "EmailValidationError";
  }
}

export class EmailInProgressError extends Error {
  public readonly retryable = true;

  public constructor() {
    super("This email request is already being processed.");
    this.name = "EmailInProgressError";
  }
}

export class EmailProviderError extends Error {
  public constructor(
    message: string,
    public readonly outcome: EmailProviderFailureOutcome,
    public readonly statusCode?: number,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "EmailProviderError";
  }
}

/* ============================================================
   BUSINESS EVENT PAYLOADS
============================================================ */

export interface AdminAccountCreatedEmailPayload {
  readonly email: string;
  readonly firstName: string;
  readonly accountName: string;
}

export interface EmailSendRequestedPayload {
  readonly recipient: EmailRecipient;
  readonly templateIdentifier: EmailTemplateIdentifier | string;
  readonly content: EmailContent;
  readonly idempotencyKey?: string;
}

/* ============================================================
   EVENT VALIDATION SCHEMAS
============================================================ */

export const adminAccountCreatedEmailPayloadSchema = z.object({
  email: z.string().trim().email(),

  firstName: z
    .string()
    .trim()
    .min(1)
    .max(EMAIL_LIMITS.MAX_RECIPIENT_NAME_LENGTH),

  accountName: z
    .string()
    .trim()
    .min(1)
    .max(100),
});

export const emailSendRequestedPayloadSchema = z.object({
  recipient: emailRecipientSchema,

  templateIdentifier: z
    .string()
    .trim()
    .min(1)
    .max(100),

  content: z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("template"),

      template: z
        .string()
        .trim()
        .min(1)
        .max(100),

      variables: z.record(
        z.string(),
        z.string(),
      ),
    }),

    z.object({
      kind: z.literal("custom"),

      subject: z
        .string()
        .min(1)
        .max(EMAIL_LIMITS.MAX_SUBJECT_LENGTH),

      htmlContent: z
        .string()
        .max(EMAIL_LIMITS.MAX_HTML_LENGTH),

      textContent: z
        .string()
        .max(EMAIL_LIMITS.MAX_TEXT_LENGTH),
    }),
  ]),

  idempotencyKey: z
    .string()
    .min(1)
    .max(200)
    .optional(),
});