
import "server-only";

import { Kafka, logLevel, type SASLOptions } from "kafkajs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { env } from "@/config/env";

/**
 * BIZKAAR - KAFKA CONFIGURATION
 *
 * Centralized KafkaJS client configuration.
 *
 * Responsibilities:
 * - Initialize KafkaJS.
 * - Configure broker connections.
 * - Configure SASL authentication.
 * - Configure TLS certificates.
 * - Expose the Kafka client.
 *
 * IMPORTANT:
 * - Credentials are loaded from validated environment variables.
 * - This module is server-side only.
 * - No producers or consumers are created here.
 * - Connection lifecycle is managed separately.
 */

export class KafkaConfig {
  private static instance: KafkaConfig | null = null;

  private readonly client: Kafka | null;

  private constructor() {
    if (!env.isKafkaConfigured) {
      this.client = null;
      Object.freeze(this);
      return;
    }

    const configuration = env.kafka;

    if (!configuration.caCertPath) {
      throw new Error(
        "Kafka CA certificate path is missing.",
      );
    }

    if (
      !configuration.username ||
      !configuration.password ||
      configuration.brokers.length === 0
    ) {
      throw new Error(
        "Kafka connection configuration is incomplete.",
      );
    }

    const certificatePath = resolve(
      process.cwd(),
      configuration.caCertPath,
    );

    let caCertificate: string;

    try {
      caCertificate = readFileSync(
        certificatePath,
        "utf8",
      );
    } catch {
      throw new Error(
        `Unable to read Kafka CA certificate at: ${certificatePath}`,
      );
    }

    const sasl: SASLOptions = {
      mechanism: configuration.saslMechanism,
      username: configuration.username,
      password: configuration.password,
    };

    this.client = new Kafka({
      clientId: configuration.clientId,
      brokers: [...configuration.brokers],

      ssl: {
        rejectUnauthorized: true,
        ca: [caCertificate],
      },

      sasl,

      logLevel: logLevel.ERROR,

      retry: {
        initialRetryTime: 300,
        retries: 8,
      },
    });

    Object.freeze(this);
  }

  /**
   * Returns the application-wide Kafka configuration.
   */
  public static getInstance(): KafkaConfig {
    if (!KafkaConfig.instance) {
      KafkaConfig.instance = new KafkaConfig();
    }

    return KafkaConfig.instance;
  }

  /**
   * Returns the configured KafkaJS client.
   *
   * Returns null when Kafka is disabled.
   */
  public getClient(): Kafka | null {
    return this.client;
  }

  /**
   * Indicates whether Kafka is enabled and configured.
   *
   * This does not guarantee broker connectivity.
   */
  public get isConfigured(): boolean {
    return this.client !== null;
  }

  /**
   * Returns the configured consumer group ID.
   */
  public get consumerGroupId(): string {
    return env.kafka.consumerGroupId;
  }
}

/**
 * Application-wide Kafka configuration instance.
 */
export const kafkaConfig = KafkaConfig.getInstance();

/**
 * Configured KafkaJS client.
 */
export const kafkaClient = kafkaConfig.getClient();