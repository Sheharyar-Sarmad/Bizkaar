import "server-only";

import {
  Kafka,
  logLevel,
  type SASLOptions,
} from "kafkajs";

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { env } from "@/config/env";

/**
 * BIZKAAR - KAFKA CONFIGURATION
 *
 * Centralized KafkaJS configuration.
 *
 * Responsibilities:
 * - Broker configuration.
 * - TLS configuration.
 * - SASL authentication.
 * - KafkaJS client creation.
 *
 * No producer or consumer is created here.
 * Connection lifecycle is managed by KafkaConnection.
 */

const KAFKA_CONNECTION_TIMEOUT_MS = 10_000;
const KAFKA_REQUEST_TIMEOUT_MS = 30_000;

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

    if (
      !configuration.username ||
      !configuration.password ||
      configuration.brokers.length === 0
    ) {
      throw new Error(
        "Kafka connection configuration is incomplete.",
      );
    }

    if (
      configuration.brokers.some(
        (broker) =>
          !broker.includes(":") ||
          !Number.isInteger(
            Number(broker.slice(broker.lastIndexOf(":") + 1)),
          ),
      )
    ) {
      throw new Error(
        "Every Kafka broker must include a valid host and port.",
      );
    }

    const sasl: SASLOptions = {
      mechanism: configuration.saslMechanism,
      username: configuration.username,
      password: configuration.password,
    };

    let ssl:
      | {
          rejectUnauthorized: boolean;
          ca: string[];
        }
      | undefined;

    if (configuration.ssl) {
      if (!configuration.caCertPath) {
        throw new Error(
          "Kafka TLS is enabled, but the CA certificate path is missing.",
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

      if (!caCertificate.includes("-----BEGIN CERTIFICATE-----")) {
        throw new Error(
          "The Kafka CA certificate does not contain a valid PEM certificate.",
        );
      }

      ssl = {
        rejectUnauthorized: true,
        ca: [caCertificate],
      };
    }

    this.client = new Kafka({
      clientId: configuration.clientId,
      brokers: [...configuration.brokers],

      ssl,

      sasl,

      connectionTimeout: KAFKA_CONNECTION_TIMEOUT_MS,
      requestTimeout: KAFKA_REQUEST_TIMEOUT_MS,

      logLevel: logLevel.ERROR,

      retry: {
        initialRetryTime: 300,
        retries: 8,
      },
    });

    Object.freeze(this);
  }

  public static getInstance(): KafkaConfig {
    if (!KafkaConfig.instance) {
      KafkaConfig.instance = new KafkaConfig();
    }

    return KafkaConfig.instance;
  }

  public getClient(): Kafka | null {
    return this.client;
  }

  /**
   * Indicates whether Kafka is configured.
   *
   * Does not prove live broker connectivity.
   */
  public get isConfigured(): boolean {
    return this.client !== null;
  }

  public get consumerGroupId(): string {
    return env.kafka.consumerGroupId;
  }
}

export const kafkaConfig = KafkaConfig.getInstance();

export const kafkaClient = kafkaConfig.getClient();