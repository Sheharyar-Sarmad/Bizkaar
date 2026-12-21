
import "server-only";

import { Pool, type PoolClient } from "pg";

import { env } from "@/config/env";

/**
 * BIZKAAR - DATABASE CONFIGURATION
 *
 * Centralized PostgreSQL connection management.
 *
 * Responsibilities:
 * - Initialize the PostgreSQL connection pool.
 * - Configure connection limits and timeouts.
 * - Expose the database pool.
 * - Monitor pool errors.
 * - Provide database health checks.
 * - Manage graceful disconnection.
 *
 * IMPORTANT:
 * - Uses validated environment variables.
 * - Does not contain SQL business operations.
 * - Database operations belong in infrastructure repositories.
 * - Uses the Node.js runtime.
 * - Server-side only.
 */

export class DatabaseConfig {
  private static instance: DatabaseConfig | null = null;

  private readonly pool: Pool;

  private constructor() {
    this.pool = new Pool({
      connectionString: env.databaseUrl,

      max: env.databasePoolMax,

      idleTimeoutMillis: 30_000,

      connectionTimeoutMillis: 10_000,

      application_name: "bizkaar",

      allowExitOnIdle: false,
    });

    this.registerEventListeners();

    Object.freeze(this);
  }

  /**
   * Registers PostgreSQL pool event listeners.
   */
  private registerEventListeners(): void {
    this.pool.on("connect", () => {
      console.info(
        "[Bizkaar Database] New PostgreSQL connection established.",
      );
    });

    this.pool.on("acquire", () => {
      // A pooled connection has been acquired.
    });

    this.pool.on("remove", () => {
      console.info(
        "[Bizkaar Database] PostgreSQL connection removed from pool.",
      );
    });

    this.pool.on("error", (error) => {
      console.error(
        "[Bizkaar Database] Unexpected idle client error:",
        error.message,
      );
    });
  }

  /**
   * Returns the application-wide database configuration.
   */
  public static getInstance(): DatabaseConfig {
    if (!DatabaseConfig.instance) {
      DatabaseConfig.instance = new DatabaseConfig();
    }

    return DatabaseConfig.instance;
  }

  /**
   * Returns the PostgreSQL connection pool.
   */
  public getPool(): Pool {
    return this.pool;
  }

  /**
   * Returns current PostgreSQL pool statistics.
   */
  public get poolStats() {
    return Object.freeze({
      totalConnections: this.pool.totalCount,
      idleConnections: this.pool.idleCount,
      waitingRequests: this.pool.waitingCount,
    });
  }

  /**
   * Checks whether PostgreSQL is reachable.
   */
  public async healthCheck(): Promise<boolean> {
    let client: PoolClient | undefined;

    try {
      client = await this.pool.connect();

      await client.query("SELECT 1");

      return true;
    } catch {
      return false;
    } finally {
      client?.release();
    }
  }

  /**
   * Gracefully closes the PostgreSQL connection pool.
   */
  public async disconnect(): Promise<void> {
    await this.pool.end();
  }
}

/**
 * Application-wide database configuration instance.
 */
export const databaseConfig = DatabaseConfig.getInstance();

/**
 * Configured PostgreSQL connection pool.
 */
export const databasePool = databaseConfig.getPool();