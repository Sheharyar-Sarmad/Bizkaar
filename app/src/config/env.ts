
import "server-only";

import { Buffer } from "node:buffer";
import { z } from "zod";

/**
 * BIZKAAR - ENVIRONMENT CONFIGURATION
 *
 * Centralized environment validation and configuration access.
 *
 * Responsibilities:
 * - Load environment variables.
 * - Validate environment configuration.
 * - Expose typed, immutable configuration.
 * - Validate infrastructure credentials.
 * - Validate external service integrations.
 *
 * IMPORTANT:
 * - Server-side only.
 * - Never expose secrets to client-side code.
 * - No business logic or infrastructure initialization.
 */

// -----------------------------------------------------------------------------
// Shared schemas
// -----------------------------------------------------------------------------

const optionalString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

const optionalEmail = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().email().optional(),
);

const optionalUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().url().optional(),
);

const booleanSchema = z.preprocess((value) => {
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}, z.boolean());

// -----------------------------------------------------------------------------
// Environment schema
// -----------------------------------------------------------------------------

const environmentSchema = z
  .object({
    // Application
    APP_PHASE: z
      .enum(["development", "staging", "production"])
      .default("development"),

    NEXT_PUBLIC_APP_URL: z.string().url(),

    // PostgreSQL
    DATABASE_URL: z.string().min(1),

    DB_POOL_MAX: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(10),

    // Redis
    REDIS_URL: z.string().url(),

    REDIS_KEY_PREFIX: z
      .string()
      .trim()
      .min(1)
      .default("bizkaar:"),

    // Kafka
    KAFKA_ENABLED: booleanSchema.default(false),

    KAFKA_BROKERS: optionalString,

    KAFKA_CLIENT_ID: z
      .string()
      .default("bizkaar"),

    KAFKA_CONSUMER_GROUP_ID: z
      .string()
      .default("bizkaar-workers"),

    KAFKA_SASL_MECHANISM: z
      .enum(["scram-sha-256", "scram-sha-512"])
      .default("scram-sha-256"),

    KAFKA_SASL_USERNAME: optionalString,

    KAFKA_SASL_PASSWORD: optionalString,

    KAFKA_SSL: booleanSchema.default(true),

    KAFKA_CA_CERT_PATH: optionalString,

    // AI service
    AI_SERVICE_URL: z.string().url(),

    // Cloudinary
    CLOUDINARY_CLOUD_NAME: optionalString,

    CLOUDINARY_API_KEY: optionalString,

    CLOUDINARY_API_SECRET: optionalString,

    // Safepay
    SAFEPAY_ENV: z
      .enum(["sandbox", "production"])
      .default("sandbox"),

    SAFEPAY_BASE_URL: optionalString,

    SAFEPAY_API_KEY: optionalString,

    SAFEPAY_SECRET_KEY: optionalString,

    SAFEPAY_WEBHOOK_SECRET: optionalString,

    // Clerk authentication
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: optionalString,

    CLERK_SECRET_KEY: optionalString,

    // Sentry error monitoring
    SENTRY_DSN: optionalUrl,

    // Brevo transactional email
    BREVO_API_KEY: optionalString,

    BREVO_SENDER_NAME: optionalString,

    BREVO_SENDER_EMAIL: optionalEmail,

    // Brevo webhook authentication
    BREVO_WEBHOOK_BEARER_TOKEN: optionalString,

    // Rate limiting
    RATE_LIMIT_ENABLED: booleanSchema.default(true),

    RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(60_000),

    RATE_LIMIT_DEFAULT_MAX: z.coerce
      .number()
      .int()
      .positive()
      .default(100),

    RATE_LIMIT_AUTH_MAX: z.coerce
      .number()
      .int()
      .positive()
      .default(10),

    RATE_LIMIT_AI_MAX: z.coerce
      .number()
      .int()
      .positive()
      .default(20),

    RATE_LIMIT_UPLOAD_MAX: z.coerce
      .number()
      .int()
      .positive()
      .default(20),

    RATE_LIMIT_KEY_PREFIX: z
      .string()
      .trim()
      .min(1)
      .default("bizkaar:ratelimit:"),

    // Application encryption
    APP_ENCRYPTION_KEY: optionalString,

    // Logging
    LOG_LEVEL: z
      .enum(["debug", "info", "warn", "error"])
      .default("info"),
  })
  .superRefine((values, context) => {
    // -------------------------------------------------------------------------
    // Cloudinary validation
    // -------------------------------------------------------------------------

    const cloudinaryCredentials = [
      values.CLOUDINARY_CLOUD_NAME,
      values.CLOUDINARY_API_KEY,
      values.CLOUDINARY_API_SECRET,
    ];

    const configuredCloudinary =
      cloudinaryCredentials.filter(Boolean).length;

    if (
      configuredCloudinary !== 0 &&
      configuredCloudinary !== 3
    ) {
      context.addIssue({
        code: "custom",
        path: ["CLOUDINARY_API_SECRET"],
        message:
          "All Cloudinary credentials must be configured together.",
      });
    }

    // -------------------------------------------------------------------------
    // Safepay validation
    // -------------------------------------------------------------------------

    const safepayCredentials = [
      values.SAFEPAY_BASE_URL,
      values.SAFEPAY_API_KEY,
      values.SAFEPAY_SECRET_KEY,
      values.SAFEPAY_WEBHOOK_SECRET,
    ];

    const configuredSafepay =
      safepayCredentials.filter(Boolean).length;

    if (
      configuredSafepay !== 0 &&
      configuredSafepay !== 4
    ) {
      context.addIssue({
        code: "custom",
        path: ["SAFEPAY_API_KEY"],
        message:
          "All Safepay credentials must be configured together.",
      });
    }

    // -------------------------------------------------------------------------
    // Kafka validation
    // -------------------------------------------------------------------------

    if (values.KAFKA_ENABLED) {
      const requiredKafkaValues = [
        ["KAFKA_BROKERS", values.KAFKA_BROKERS],
        ["KAFKA_SASL_USERNAME", values.KAFKA_SASL_USERNAME],
        ["KAFKA_SASL_PASSWORD", values.KAFKA_SASL_PASSWORD],
        ["KAFKA_CA_CERT_PATH", values.KAFKA_CA_CERT_PATH],
      ] as const;

      for (const [field, value] of requiredKafkaValues) {
        if (!value) {
          context.addIssue({
            code: "custom",
            path: [field],
            message: `${field} is required when Kafka is enabled.`,
          });
        }
      }

      if (!values.KAFKA_SSL) {
        context.addIssue({
          code: "custom",
          path: ["KAFKA_SSL"],
          message:
            "TLS must be enabled for this Kafka configuration.",
        });
      }
    }

    // -------------------------------------------------------------------------
    // Clerk validation
    // -------------------------------------------------------------------------

    const clerkCredentials = [
      values.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
      values.CLERK_SECRET_KEY,
    ];

    const configuredClerk =
      clerkCredentials.filter(Boolean).length;

    if (
      configuredClerk !== 0 &&
      configuredClerk !== 2
    ) {
      context.addIssue({
        code: "custom",
        path: ["CLERK_SECRET_KEY"],
        message:
          "Both Clerk Publishable Key and Secret Key must be configured together.",
      });
    }

    // Prevent mixing development and production credentials.
    const publishableKey =
      values.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

    const secretKey = values.CLERK_SECRET_KEY;

    if (publishableKey && secretKey) {
      const publishableIsTest =
        publishableKey.startsWith("pk_test_");

      const publishableIsLive =
        publishableKey.startsWith("pk_live_");

      const secretIsTest =
        secretKey.startsWith("sk_test_");

      const secretIsLive =
        secretKey.startsWith("sk_live_");

      if (
        (publishableIsTest && secretIsLive) ||
        (publishableIsLive && secretIsTest)
      ) {
        context.addIssue({
          code: "custom",
          path: ["CLERK_SECRET_KEY"],
          message:
            "Clerk Publishable Key and Secret Key must belong to the same environment.",
        });
      }
    }

    // -------------------------------------------------------------------------
    // Brevo validation
    // -------------------------------------------------------------------------

    const brevoCredentials = [
      values.BREVO_API_KEY,
      values.BREVO_SENDER_NAME,
      values.BREVO_SENDER_EMAIL,
    ];

    const configuredBrevo =
      brevoCredentials.filter(Boolean).length;

    if (
      configuredBrevo !== 0 &&
      configuredBrevo !== 3
    ) {
      context.addIssue({
        code: "custom",
        path: ["BREVO_API_KEY"],
        message:
          "Brevo API key, sender name, and sender email must be configured together.",
      });
    }

    // -------------------------------------------------------------------------
    // Application encryption validation
    // -------------------------------------------------------------------------

    if (values.APP_ENCRYPTION_KEY) {
      const key = values.APP_ENCRYPTION_KEY;

      const isValidBase64 =
        /^[A-Za-z0-9+/]{43}=$/.test(key) &&
        Buffer.from(key, "base64").length === 32;

      if (!isValidBase64) {
        context.addIssue({
          code: "custom",
          path: ["APP_ENCRYPTION_KEY"],
          message:
            "Encryption key must be a valid Base64-encoded 32-byte key.",
        });
      }
    }

    // Production must have an encryption key.
    if (
      values.APP_PHASE === "production" &&
      !values.APP_ENCRYPTION_KEY
    ) {
      context.addIssue({
        code: "custom",
        path: ["APP_ENCRYPTION_KEY"],
        message:
          "APP_ENCRYPTION_KEY is required in production.",
      });
    }
  });

type EnvironmentValues = z.infer<
  typeof environmentSchema
>;

// -----------------------------------------------------------------------------
// Environment configuration
// -----------------------------------------------------------------------------

/**
 * Centralized, immutable application environment.
 *
 * This class contains no business logic and performs
 * no infrastructure initialization.
 */
export class EnvironmentConfig {
  private static instance: EnvironmentConfig | null = null;

  private constructor(
    private readonly values: EnvironmentValues,
  ) {
    Object.freeze(this.values);
  }

  /**
   * Creates and validates the environment configuration.
   */
  public static load(): EnvironmentConfig {
    if (this.instance) {
      return this.instance;
    }

    const result = environmentSchema.safeParse(process.env);

    if (!result.success) {
      const errors = result.error.issues
        .map((issue) => {
          const field = issue.path.join(".");
          return `  - ${field}: ${issue.message}`;
        })
        .join("\n");

      throw new Error(
        `Invalid Bizkaar environment configuration:\n${errors}`,
      );
    }

    this.instance = new EnvironmentConfig(result.data);

    return this.instance;
  }

  // ---------------------------------------------------------------------------
  // Application
  // ---------------------------------------------------------------------------

  public get appPhase() {
    return this.values.APP_PHASE;
  }

  public get appUrl() {
    return this.values.NEXT_PUBLIC_APP_URL;
  }

  public get isProduction(): boolean {
    return this.values.APP_PHASE === "production";
  }

  public get isDevelopment(): boolean {
    return this.values.APP_PHASE === "development";
  }

  // ---------------------------------------------------------------------------
  // PostgreSQL
  // ---------------------------------------------------------------------------

  public get databaseUrl() {
    return this.values.DATABASE_URL;
  }

  public get databasePoolMax() {
    return this.values.DB_POOL_MAX;
  }

  // ---------------------------------------------------------------------------
  // Redis
  // ---------------------------------------------------------------------------

  public get redisUrl() {
    return this.values.REDIS_URL;
  }

  public get redisKeyPrefix() {
    return this.values.REDIS_KEY_PREFIX;
  }

  // ---------------------------------------------------------------------------
  // Kafka
  // ---------------------------------------------------------------------------

  public get kafka() {
    return Object.freeze({
      enabled: this.values.KAFKA_ENABLED,

      brokers: Object.freeze(
        (this.values.KAFKA_BROKERS ?? "")
          .split(",")
          .map((broker) => broker.trim())
          .filter(Boolean),
      ),

      clientId: this.values.KAFKA_CLIENT_ID,

      consumerGroupId:
        this.values.KAFKA_CONSUMER_GROUP_ID,

      saslMechanism:
        this.values.KAFKA_SASL_MECHANISM,

      username: this.values.KAFKA_SASL_USERNAME,

      password: this.values.KAFKA_SASL_PASSWORD,

      ssl: this.values.KAFKA_SSL,

      caCertPath: this.values.KAFKA_CA_CERT_PATH,
    });
  }

  public get isKafkaConfigured(): boolean {
    const kafka = this.values;

    return Boolean(
      kafka.KAFKA_ENABLED &&
        kafka.KAFKA_BROKERS &&
        kafka.KAFKA_SASL_USERNAME &&
        kafka.KAFKA_SASL_PASSWORD &&
        kafka.KAFKA_SSL &&
        kafka.KAFKA_CA_CERT_PATH,
    );
  }

  // ---------------------------------------------------------------------------
  // AI service
  // ---------------------------------------------------------------------------

  public get aiServiceUrl() {
    return this.values.AI_SERVICE_URL;
  }

  // ---------------------------------------------------------------------------
  // Cloudinary
  // ---------------------------------------------------------------------------

  public get cloudinary() {
    return Object.freeze({
      cloudName: this.values.CLOUDINARY_CLOUD_NAME,
      apiKey: this.values.CLOUDINARY_API_KEY,
      apiSecret: this.values.CLOUDINARY_API_SECRET,
    });
  }

  public get isCloudinaryConfigured(): boolean {
    return Boolean(
      this.values.CLOUDINARY_CLOUD_NAME &&
        this.values.CLOUDINARY_API_KEY &&
        this.values.CLOUDINARY_API_SECRET,
    );
  }

  // ---------------------------------------------------------------------------
  // Safepay
  // ---------------------------------------------------------------------------

  public get safepay() {
    return Object.freeze({
      environment: this.values.SAFEPAY_ENV,
      baseUrl: this.values.SAFEPAY_BASE_URL,
      apiKey: this.values.SAFEPAY_API_KEY,
      secretKey: this.values.SAFEPAY_SECRET_KEY,
      webhookSecret: this.values.SAFEPAY_WEBHOOK_SECRET,
    });
  }

  public get isSafepayConfigured(): boolean {
    const payment = this.safepay;

    return Boolean(
      payment.baseUrl &&
        payment.apiKey &&
        payment.secretKey &&
        payment.webhookSecret &&
        !payment.apiKey.startsWith("dummy_") &&
        !payment.secretKey.startsWith("dummy_") &&
        !payment.webhookSecret.startsWith("dummy_") &&
        !payment.baseUrl.includes("example.com"),
    );
  }

  // ---------------------------------------------------------------------------
  // Clerk authentication
  // ---------------------------------------------------------------------------

  public get clerk() {
    return Object.freeze({
      publishableKey:
        this.values.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
      secretKey: this.values.CLERK_SECRET_KEY,
    });
  }

  public get isClerkConfigured(): boolean {
    return Boolean(
      this.values.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
        this.values.CLERK_SECRET_KEY,
    );
  }

  // ---------------------------------------------------------------------------
  // Sentry error monitoring
  // ---------------------------------------------------------------------------

  public get sentry() {
    return Object.freeze({
      dsn: this.values.SENTRY_DSN,
    });
  }

  public get sentryDsn() {
    return this.values.SENTRY_DSN;
  }

  public get isSentryConfigured(): boolean {
    return Boolean(this.values.SENTRY_DSN);
  }

  // ---------------------------------------------------------------------------
  // Brevo transactional email
  // ---------------------------------------------------------------------------

  public get brevo() {
    return Object.freeze({
      apiKey: this.values.BREVO_API_KEY,
      senderName: this.values.BREVO_SENDER_NAME,
      senderEmail: this.values.BREVO_SENDER_EMAIL,
    });
  }

  public get isBrevoConfigured(): boolean {
    return Boolean(
      this.values.BREVO_API_KEY &&
        this.values.BREVO_SENDER_NAME &&
        this.values.BREVO_SENDER_EMAIL,
    );
  }

  /**
   * Secret used to authenticate incoming Brevo webhooks.
   *
   * Optional at configuration level so the application can start
   * without webhook processing configured. The webhook service
   * must reject requests when this value is unavailable.
   */
  public get brevoWebhookBearerToken(): string | undefined {
    return this.values.BREVO_WEBHOOK_BEARER_TOKEN;
  }

  // ---------------------------------------------------------------------------
  // Rate limiting
  // ---------------------------------------------------------------------------

  public get rateLimit() {
    return Object.freeze({
      enabled: this.values.RATE_LIMIT_ENABLED,
      windowMs: this.values.RATE_LIMIT_WINDOW_MS,
      defaultMax: this.values.RATE_LIMIT_DEFAULT_MAX,
      authMax: this.values.RATE_LIMIT_AUTH_MAX,
      aiMax: this.values.RATE_LIMIT_AI_MAX,
      uploadMax: this.values.RATE_LIMIT_UPLOAD_MAX,
      keyPrefix: this.values.RATE_LIMIT_KEY_PREFIX,
    });
  }

  // ---------------------------------------------------------------------------
  // Application encryption
  // ---------------------------------------------------------------------------

  public get encryptionKey(): string | undefined {
    return this.values.APP_ENCRYPTION_KEY;
  }

  // ---------------------------------------------------------------------------
  // Logging
  // ---------------------------------------------------------------------------

  public get logLevel() {
    return this.values.LOG_LEVEL;
  }
}

// -----------------------------------------------------------------------------
// Application-wide validated environment instance
// -----------------------------------------------------------------------------

export const env = EnvironmentConfig.load();
