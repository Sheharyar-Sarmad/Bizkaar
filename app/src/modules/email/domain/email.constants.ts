
/**
 * BIZKAAR - EMAIL DOMAIN CONSTANTS
 */

export const EMAIL_AGGREGATE_TYPE = "EMAIL" as const;
export const EMAIL_EVENT_VERSION = 1 as const;

export const EMAIL_EVENTS = {
  ADMIN_ACCOUNT_CREATED: "ADMIN_ACCOUNT_CREATED",
  EMAIL_SEND_REQUESTED: "EMAIL_SEND_REQUESTED",
} as const;

export const EMAIL_TOPICS = {
  DOMAIN_EVENTS: "bizkaar.domain-events",
  EMAIL_REQUESTS: "bizkaar.email-requests",
  DEAD_LETTER: "bizkaar.dead-letter",
} as const;

export const EMAIL_CONSUMER = {
  NAME: "bizkaar-email-consumer",
  GROUP_ID: "bizkaar-email-consumer-v1",
} as const;

export const EMAIL_STATUSES = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  ACCEPTED: "ACCEPTED",
  DELIVERED: "DELIVERED",
  BOUNCED: "BOUNCED",
  FAILED: "FAILED",
  UNCERTAIN: "UNCERTAIN",
} as const;

export const EMAIL_PROVIDER_OUTCOMES = {
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  NOT_SENT: "NOT_SENT",
  UNCERTAIN: "UNCERTAIN",
} as const;

export const EMAIL_TEMPLATES = {
  ADMIN_ACCOUNT_CREATED: "ADMIN_ACCOUNT_CREATED",
} as const;

export const EMAIL_LIMITS = {
  MAX_RECIPIENT_EMAIL_LENGTH: 254,
  MAX_RECIPIENT_NAME_LENGTH: 150,
  MAX_SUBJECT_LENGTH: 200,
  MAX_HTML_LENGTH: 500_000,
  MAX_TEXT_LENGTH: 200_000,
  MAX_TAG_LENGTH: 50,
  MAX_UNCERTAIN_ATTEMPTS: 2,
  STALE_PROCESSING_SECONDS: 300,
} as const;

export const WEBHOOK_LIMITS = {
  MAX_BATCH_EVENTS: 100,
  MAX_REASON_LENGTH: 2_000,
} as const;

export const BREVO_WEBHOOK_EVENTS = {
  DELIVERED: "delivered",
  SOFT_BOUNCE: "soft_bounce",
  HARD_BOUNCE: "hard_bounce",
  INVALID_EMAIL: "invalid_email",
  INVALID: "invalid",
  BLOCKED: "blocked",
  ERROR: "error",
} as const;

export const EMAIL_PROVIDER_NAME = "BREVO" as const;
export const EMAIL_DELIVERY_PROVIDER = "BREVO" as const;
