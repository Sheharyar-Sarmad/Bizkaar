
import "server-only";

import { env } from "./env";

/**
 * BIZKAAR - CLERK CONFIGURATION
 *
 * Responsibilities:
 * - Expose Clerk application credentials.
 * - Keep secret credentials server-side.
 * - Provide configuration status and environment detection.
 *
 * IMPORTANT:
 * - Server-side only.
 * - Does not initialize the Clerk SDK.
 * - Does not implement authentication or authorization.
 * - Tenant roles and permissions belong to Bizkaar.
 */

class ClerkConfig {
  private static instance: ClerkConfig | null = null;

  private constructor() {
    Object.freeze(this);
  }

  /**
   * Returns the singleton configuration instance.
   */
  public static getInstance(): ClerkConfig {
    if (!this.instance) {
      this.instance = new ClerkConfig();
    }

    return this.instance;
  }

  /**
   * Returns Clerk application credentials.
   * Never expose secretKey to client-side code.
   */
  public get credentials() {
    return Object.freeze({
      publishableKey: env.clerk.publishableKey,
      secretKey: env.clerk.secretKey,
    });
  }

  /**
   * Returns the Clerk publishable key.
   */
  public get publishableKey(): string | undefined {
    return env.clerk.publishableKey;
  }

  /**
   * Returns the Clerk secret key.
   * Server-side access only.
   */
  public get secretKey(): string | undefined {
    return env.clerk.secretKey;
  }

  /**
   * Indicates whether both credentials are configured.
   */
  public get isConfigured(): boolean {
    return env.isClerkConfigured;
  }

  /**
   * Identifies development credentials.
   */
  public get isDevelopment(): boolean {
    return this.publishableKey?.startsWith("pk_test_") ?? false;
  }

  /**
   * Identifies production credentials.
   */
  public get isProduction(): boolean {
    return this.publishableKey?.startsWith("pk_live_") ?? false;
  }
}

export const clerkConfig = ClerkConfig.getInstance();
