
import "server-only";

import { env } from "./env";

/**
 * BIZKAAR - SENTRY CONFIGURATION
 *
 * Responsibilities:
 * - Expose Sentry project configuration.
 * - Identify the application environment.
 * - Provide monitoring configuration status.
 *
 * IMPORTANT:
 * - Server-side only.
 * - Does not initialize the Sentry SDK.
 * - Does not capture or report errors.
 * - SDK initialization belongs in Next.js instrumentation files.
 */

class SentryConfig {
  private static instance: SentryConfig | null = null;

  private constructor() {
    Object.freeze(this);
  }

  /**
   * Returns the singleton configuration instance.
   */
  public static getInstance(): SentryConfig {
    if (!this.instance) {
      this.instance = new SentryConfig();
    }

    return this.instance;
  }

  /**
   * Returns Sentry project configuration.
   */
  public get project() {
    return Object.freeze({
      dsn: env.sentryDsn,
      environment: env.appPhase,
    });
  }

  /**
   * Returns the configured DSN.
   */
  public get dsn(): string | undefined {
    return env.sentryDsn;
  }

  /**
   * Returns the current Sentry environment.
   */
  public get environment(): string {
    return env.appPhase;
  }

  /**
   * Indicates whether Sentry is configured.
   */
  public get isConfigured(): boolean {
    return env.isSentryConfigured;
  }

  /**
   * Indicates production environment.
   */
  public get isProduction(): boolean {
    return env.isProduction;
  }

  /**
   * Indicates development environment.
   */
  public get isDevelopment(): boolean {
    return env.isDevelopment;
  }
}

export const sentryConfig = SentryConfig.getInstance();