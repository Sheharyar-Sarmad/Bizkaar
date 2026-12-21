import "server-only";

import type Redis from "ioredis";

import { redisConfig } from "@/config/redis.config";

import {
  ConnectionError,
  elapsedMs,
  toSafeMessage,
  withTimeout,
  type ConnectionHealth,
} from "./connection.shared";

/**
 * BIZKAAR - REDIS CONNECTION
 *
 * Lifecycle management for the shared ioredis client.
 *
 * Responsibilities:
 * - Explicitly connect the lazyConnect client, handling every ioredis state.
 * - Provide a PING-based health check.
 * - Provide an idempotent graceful shutdown.
 *
 * IMPORTANT:
 * - Does NOT create a client. The client is owned by RedisConfig.
 * - The client applies REDIS_KEY_PREFIX automatically. Never prepend the
 *   prefix to keys yourself.
 * - Nothing connects at import time.
 * - Do not call shutdown() per request; only on process termination.
 */

const CONNECT_TIMEOUT_MS = 15_000;

export class RedisConnection {
  private static instance: RedisConnection | null = null;

  private pending: Promise<void> | null = null;
  private shutdownPromise: Promise<void> | null = null;

  private constructor() {}

  public static getInstance(): RedisConnection {
    if (!RedisConnection.instance) {
      RedisConnection.instance = new RedisConnection();
    }

    return RedisConnection.instance;
  }

  private get client(): Redis {
    return redisConfig.getClient();
  }

  public get isShutDown(): boolean {
    return this.shutdownPromise !== null;
  }

  /**
   * True when the client is connected and ready for commands.
   */
  public get isReady(): boolean {
    return !this.isShutDown && this.client.status === "ready";
  }

  /**
   * Connects the client if needed. Safe to call repeatedly and concurrently.
   *
   * - ready: returns immediately.
   * - wait / end: starts a new connection.
   * - connecting / connect / reconnecting / close: waits for the in-flight
   *   attempt to become ready (or end) instead of opening another.
   *
   * @throws ConnectionError on failure, timeout or after shutdown.
   */
  public async initialize(): Promise<void> {
    this.assertNotShutDown();

    if (this.client.status === "ready") {
      return;
    }

    if (!this.pending) {
      this.pending = this.establish().finally(() => {
        this.pending = null;
      });
    }

    return this.pending;
  }

  /**
   * Returns the shared client. The key prefix is applied automatically.
   *
   * @throws ConnectionError after shutdown.
   */
  public getClient(): Redis {
    this.assertNotShutDown();

    return this.client;
  }

  /**
   * Connects if necessary, then sends PING. Never throws.
   */
  public async healthCheck(): Promise<ConnectionHealth> {
    if (this.isShutDown) {
      return {
        service: "redis",
        status: "unhealthy",
        latencyMs: null,
        error: "Redis connection has been shut down.",
      };
    }

    const startedAt = performance.now();

    try {
      await this.initialize();

      const response = await this.client.ping();

      if (response !== "PONG") {
        return {
          service: "redis",
          status: "unhealthy",
          latencyMs: elapsedMs(startedAt),
          error: "Unexpected response to PING.",
        };
      }

      return {
        service: "redis",
        status: "healthy",
        latencyMs: elapsedMs(startedAt),
      };
    } catch (error) {
      return {
        service: "redis",
        status: "unhealthy",
        latencyMs: elapsedMs(startedAt),
        error: toSafeMessage(error),
      };
    }
  }

  /**
   * Gracefully closes the client. Idempotent: repeated calls return the same
   * promise. Intended for process shutdown only.
   */
  public shutdown(): Promise<void> {
    if (!this.shutdownPromise) {
      this.shutdownPromise = this.close();
    }

    return this.shutdownPromise;
  }

  private async establish(): Promise<void> {
    const client = this.client;

    switch (client.status) {
      case "ready":
        return;

      case "wait":
      case "end":
        try {
          await withTimeout(
            client.connect(),
            CONNECT_TIMEOUT_MS,
            () => this.failure("REDIS_CONNECT_TIMEOUT", "Connection timed out."),
          );
        } catch (error) {
          // Stop background retries so a failed attempt leaves no live socket.
          client.disconnect();

          throw error instanceof ConnectionError
            ? error
            : this.failure(
                "REDIS_CONNECTION_FAILED",
                toSafeMessage(error),
                error,
              );
        }
        return;

      default:
        // connecting | connect | reconnecting | close
        await this.waitUntilReady();
    }
  }

  private waitUntilReady(): Promise<void> {
    const client = this.client;

    return new Promise<void>((resolve, reject) => {
      const cleanup = (): void => {
        clearTimeout(timer);
        client.off("ready", onReady);
        client.off("end", onEnd);
      };

      const onReady = (): void => {
        cleanup();
        resolve();
      };

      const onEnd = (): void => {
        cleanup();
        reject(
          this.failure(
            "REDIS_CONNECTION_FAILED",
            "Connection ended before becoming ready.",
          ),
        );
      };

      const timer = setTimeout(() => {
        cleanup();
        reject(this.failure("REDIS_CONNECT_TIMEOUT", "Connection timed out."));
      }, CONNECT_TIMEOUT_MS);

      client.on("ready", onReady);
      client.on("end", onEnd);

      // Guard against the state changing before listeners were attached.
      if (client.status === "ready") {
        onReady();
      }
    });
  }

  private async close(): Promise<void> {
    const client = this.client;

    if (client.status === "end") {
      return;
    }

    if (client.status === "ready") {
      try {
        await client.quit();
        console.info("[Bizkaar Redis] Connection closed gracefully.");
        return;
      } catch (error) {
        console.warn(
          "[Bizkaar Redis] QUIT failed, forcing disconnect:",
          toSafeMessage(error),
        );
      }
    }

    client.disconnect();
  }

  private failure(
    code: string,
    detail: string,
    cause?: unknown,
  ): ConnectionError {
    return new ConnectionError(
      "redis",
      code,
      `Redis connection failed: ${detail}`,
      { cause },
    );
  }

  private assertNotShutDown(): void {
    if (this.isShutDown) {
      throw new ConnectionError(
        "redis",
        "REDIS_SHUT_DOWN",
        "Redis connection has been shut down.",
      );
    }
  }
}

export const redisConnection = RedisConnection.getInstance();