
import "server-only";

import { redisConnection } from "@/infrastructure/connections";

// ============================================================
// CONFIGURATION
// ============================================================

const CACHE_TTL_SECONDS = 120;
const CACHE_PREFIX = "platform-admin";

// ============================================================
// CACHE DOMAINS
// ============================================================

type CacheDomain =
  | "categories"
  | "plans"
  | "tenants"
  | "tenant-subscriptions";

// ============================================================
// PLATFORM ADMIN CACHE
// ============================================================

export class PlatformAdminCache {
  private versionKey(domain: CacheDomain): string {
    return `${CACHE_PREFIX}:${domain}:version`;
  }

  // ----------------------------------------------------------
  // CACHE VERSION
  // ----------------------------------------------------------

  private async version(domain: CacheDomain): Promise<number> {
    await redisConnection.initialize();

    const client = redisConnection.getClient();
    const key = this.versionKey(domain);

    // Initialize the version without overwriting an existing one.
    await client.set(key, "1", "NX");

    const value = await client.get(key);

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new Error(
        `Invalid Redis cache version for domain: ${domain}`,
      );
    }

    return parsed;
  }

  // ----------------------------------------------------------
  // READ CACHE
  // ----------------------------------------------------------

  private async read<T>(key: string): Promise<T | null> {
    try {
      await redisConnection.initialize();

      const value = await redisConnection
        .getClient()
        .get(key);

      if (value === null) {
        return null;
      }

      return JSON.parse(value) as T;
    } catch (error) {
      console.warn(
        "[Platform Admin Cache] Read failed:",
        error,
      );

      return null;
    }
  }

  // ----------------------------------------------------------
  // WRITE CACHE
  // ----------------------------------------------------------

  private async write<T>(
    key: string,
    value: T,
  ): Promise<void> {
    try {
      await redisConnection.initialize();

      await redisConnection
        .getClient()
        .set(
          key,
          JSON.stringify(value),
          "EX",
          CACHE_TTL_SECONDS,
        );
    } catch (error) {
      console.warn(
        "[Platform Admin Cache] Write failed:",
        error,
      );
    }
  }

  // ----------------------------------------------------------
  // GET OR LOAD
  // ----------------------------------------------------------

  public async getOrLoad<T>(
    domain: CacheDomain,
    identifier: string,
    loader: () => Promise<T>,
  ): Promise<T> {
    let version: number;

    try {
      version = await this.version(domain);
    } catch (error) {
      console.warn(
        "[Platform Admin Cache] Version lookup failed:",
        error,
      );

      return loader();
    }

    const key =
      `${CACHE_PREFIX}:${domain}:v${version}:${identifier}`;

    const cached = await this.read<T>(key);

    if (cached !== null) {
      return cached;
    }

    const result = await loader();

    await this.write(key, result);

    return result;
  }

  // ----------------------------------------------------------
  // INVALIDATE CACHE
  // ----------------------------------------------------------

  public async invalidate(
    ...domains: CacheDomain[]
  ): Promise<void> {
    try {
      await redisConnection.initialize();

      const client = redisConnection.getClient();

      for (const domain of new Set(domains)) {
        const key = this.versionKey(domain);

        // Ensure INCR starts from a known version.
        await client.set(key, "1", "NX");

        // Incrementing changes the namespace used by future reads.
        await client.incr(key);
      }
    } catch (error) {
      // Database writes have already committed.
      // Redis failure must not turn a successful database write
      // into a reported application failure.

      console.error(
        "[Platform Admin Cache] Invalidation failed:",
        error,
      );
    }
  }
}

// ============================================================
// SINGLETON INSTANCE
// ============================================================

export const platformAdminCache = new PlatformAdminCache();
