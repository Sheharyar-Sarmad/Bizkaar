
import "server-only";

import { BrevoClient } from "@getbrevo/brevo";
import { env } from "./env";

/**
 * BIZKAAR - BREVO CONFIGURATION
 *
 * Responsibilities:
 * - Initialize and manage the Brevo SDK client.
 * - Provide transactional email sender configuration.
 * - Keep API credentials server-side.
 *
 * IMPORTANT:
 * - Server-side only.
 * - Does not contain email business logic.
 * - Does not send emails directly.
 * - Email operations belong in infrastructure adapters.
 */

class BrevoConfig {
  private static instance: BrevoConfig | null = null;

  private client: BrevoClient | null = null;

  private constructor() {}

  /**
   * Returns the singleton configuration instance.
   */
  public static getInstance(): BrevoConfig {
    if (!this.instance) {
      this.instance = new BrevoConfig();
    }

    return this.instance;
  }

  /**
   * Returns the lazily initialized Brevo SDK client.
   */
  public getClient(): BrevoClient {
    if (!this.isConfigured) {
      throw new Error(
        "Brevo is not configured. Check your environment credentials.",
      );
    }

    if (!this.client) {
      this.client = new BrevoClient({
        apiKey: env.brevo.apiKey!,
        timeoutInSeconds: 30,
        maxRetries: 2,
      });
    }

    return this.client;
  }

  /**
   * Returns the verified transactional email sender.
   */
  public get sender() {
    if (!this.isConfigured) {
      throw new Error("Brevo sender configuration is unavailable.");
    }

    return Object.freeze({
      name: env.brevo.senderName!,
      email: env.brevo.senderEmail!,
    });
  }

  /**
   * Indicates whether all Brevo credentials are configured.
   */
  public get isConfigured(): boolean {
    return env.isBrevoConfigured;
  }
}

export const brevoConfig = BrevoConfig.getInstance();
