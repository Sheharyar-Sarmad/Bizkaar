import "server-only";

import Redis from "ioredis";

import { env } from "@/config/env";

/**
 * BIZKAAR - REDIS CONFIGURATION
 *
 * Centralized Redis client configuration using ioredis.
 *
 * Responsibilities:
 * - Initialize the Redis client.
 * - Configure connection behavior.
 * - Apply the global Redis key prefix.
 * - Expose the configured Redis client.
 * - Provide Redis health checks.
 * - Manage graceful disconnection.
 *
 * IMPORTANT:
 * - Uses validated environment variables.
 * - Supports Upstash Redis over TLS/TCP.
 * - Does not contain caching business logic.
 * - Redis operations belong in infrastructure adapters.
 * - Server-side only.
 */

export class RedisConfig {
  private static instance: RedisConfig | null = null;

  private readonly client: Redis;

  private constructor() {
    this.client = new Redis(env.redisUrl, {
      lazyConnect: true,

      enableReadyCheck: true,

      maxRetriesPerRequest: 2,

      connectTimeout: 10_000,

      keyPrefix: env.redisKeyPrefix,

      retryStrategy: (attempt) => {
        if (attempt > 5) {
          return null;
        }

        return Math.min(attempt * 500, 3_000);
      },
    });

    this.registerEventListeners();

    Object.freeze(this);
  }

  /**
   * Registers Redis connection event listeners.
   */
  private registerEventListeners(): void {
    this.client.on("connect", () => {
      console.info("[Bizkaar Redis] Connecting to Redis.");
    });

    this.client.on("ready", () => {
      console.info("[Bizkaar Redis] Redis connection is ready.");
    });

    this.client.on("error", (error) => {
      console.error("[Bizkaar Redis] Connection error:", error.message);
    });

    this.client.on("close", () => {
      console.warn("[Bizkaar Redis] Redis connection closed.");
    });

    this.client.on("reconnecting", (delay: number) => {
      console.info(`[Bizkaar Redis] Reconnecting in ${delay}ms.`);
    });

    this.client.on("end", () => {
      console.info("[Bizkaar Redis] Redis connection ended.");
    });
  }

  /**
   * Returns the application-wide Redis configuration.
   */
  public static getInstance(): RedisConfig {
    if (!RedisConfig.instance) {
      RedisConfig.instance = new RedisConfig();
    }

    return RedisConfig.instance;
  }

  /**
   * Returns the configured Redis client.
   */
  public getClient(): Redis {
    return this.client;
  }

  /**
   * Returns the configured Redis key prefix.
   */
  public get keyPrefix(): string {
    return env.redisKeyPrefix;
  }

  /**
   * Indicates whether Redis is currently ready.
   */
  public get isReady(): boolean {
    return this.client.status === "ready";
  }

  /**
   * Checks whether Redis is reachable.
   */
  public async healthCheck(): Promise<boolean> {
    try {
      if (this.client.status === "wait") {
        await this.client.connect();
      }

      const response = await this.client.ping();

      return response === "PONG";
    } catch {
      return false;
    }
  }

  /**
   * Gracefully closes the Redis connection.
   */
  public async disconnect(): Promise<void> {
    if (this.client.status === "end" || this.client.status === "close") {
      return;
    }

    if (this.client.status === "wait") {
      this.client.disconnect();
      return;
    }

    await this.client.quit();
  }
}

/**
 * Application-wide Redis configuration instance.
 */
export const redisConfig = RedisConfig.getInstance();

/**
 * Configured Redis client.
 */
export const redisClient = redisConfig.getClient();
