import "server-only";

import type { Pool, PoolClient } from "pg";

import { databaseConfig } from "@/config/database.config";

import {
  ConnectionError,
  elapsedMs,
  toSafeMessage,
  type ConnectionHealth,
} from "./connection.shared";

/**
 * BIZKAAR - DATABASE CONNECTION
 *
 * Lifecycle management for the shared PostgreSQL pool.
 *
 * Responsibilities:
 * - Verify connectivity on explicit initialization.
 * - Expose the existing pool from database.config.ts.
 * - Provide a health check with sanitized error reporting.
 * - Provide an idempotent graceful shutdown.
 *
 * IMPORTANT:
 * - Does NOT create a Pool. The pool is owned by DatabaseConfig.
 * - Nothing connects at import time.
 * - Do not call shutdown() per request; only on process termination.
 * - A pool cannot be reused after shutdown().
 */

export interface DatabasePoolStats {
  readonly totalConnections: number;
  readonly idleConnections: number;
  readonly waitingRequests: number;
}

export class DatabaseConnection {
  private static instance: DatabaseConnection | null = null;

  private initialized = false;
  private initializing: Promise<void> | null = null;
  private shutdownPromise: Promise<void> | null = null;

  private constructor() {}

  public static getInstance(): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }

    return DatabaseConnection.instance;
  }

  /**
   * True once shutdown() has been requested.
   */
  public get isShutDown(): boolean {
    return this.shutdownPromise !== null;
  }

  /**
   * True once initialize() has verified connectivity.
   * Does not reflect later outages; use healthCheck() for that.
   */
  public get isInitialized(): boolean {
    return this.initialized && !this.isShutDown;
  }

  /**
   * Current pool statistics.
   */
  public get poolStats(): DatabasePoolStats {
    return databaseConfig.poolStats;
  }

  /**
   * Verifies connectivity with a real query. Safe to call repeatedly and
   * concurrently; concurrent callers share one verification.
   *
   * @throws ConnectionError if the database is unreachable or shut down.
   */
  public async initialize(): Promise<void> {
    this.assertNotShutDown();

    if (this.initialized) {
      return;
    }

    if (!this.initializing) {
      this.initializing = this.verify()
        .then(() => {
          this.initialized = true;
        })
        .finally(() => {
          this.initializing = null;
        });
    }

    return this.initializing;
  }

  /**
   * Returns the shared PostgreSQL pool.
   *
   * @throws ConnectionError after shutdown.
   */
  public getPool(): Pool {
    this.assertNotShutDown();

    return databaseConfig.getPool();
  }

  /**
   * Runs `SELECT 1` and reports the outcome. Never throws.
   */
  public async healthCheck(): Promise<ConnectionHealth> {
    if (this.isShutDown) {
      return {
        service: "database",
        status: "unhealthy",
        latencyMs: null,
        error: "Database connection has been shut down.",
      };
    }

    const startedAt = performance.now();

    try {
      await databaseConfig.getPool().query("SELECT 1");

      return {
        service: "database",
        status: "healthy",
        latencyMs: elapsedMs(startedAt),
      };
    } catch (error) {
      return {
        service: "database",
        status: "unhealthy",
        latencyMs: elapsedMs(startedAt),
        error: toSafeMessage(error),
      };
    }
  }

  /**
   * Gracefully closes the pool. Idempotent: repeated calls return the same
   * promise. Intended for process shutdown only.
   */
  public shutdown(): Promise<void> {
    if (!this.shutdownPromise) {
      this.shutdownPromise = this.closePool();
    }

    return this.shutdownPromise;
  }

  private async verify(): Promise<void> {
    let client: PoolClient | undefined;
    let failed = false;

    try {
      client = await databaseConfig.getPool().connect();
      await client.query("SELECT 1");
    } catch (error) {
      failed = true;

      throw new ConnectionError(
        "database",
        "DATABASE_CONNECTION_FAILED",
        `Unable to connect to PostgreSQL: ${toSafeMessage(error)}`,
        { cause: error },
      );
    } finally {
      // Passing true destroys a client that errored instead of re-pooling it.
      client?.release(failed);
    }
  }

  private async closePool(): Promise<void> {
    try {
      await databaseConfig.disconnect();
      console.info("[Bizkaar Database] Connection pool closed.");
    } catch (error) {
      throw new ConnectionError(
        "database",
        "DATABASE_SHUTDOWN_FAILED",
        `Failed to close PostgreSQL pool: ${toSafeMessage(error)}`,
        { cause: error },
      );
    }
  }

  private assertNotShutDown(): void {
    if (this.isShutDown) {
      throw new ConnectionError(
        "database",
        "DATABASE_SHUT_DOWN",
        "Database connection has been shut down.",
      );
    }
  }
}

export const databaseConnection = DatabaseConnection.getInstance();