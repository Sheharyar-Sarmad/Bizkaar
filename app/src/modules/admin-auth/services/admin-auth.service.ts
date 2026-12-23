import "server-only";

import {
  createHash,
  randomBytes,
} from "node:crypto";

import { redisConnection } from
  "@/infrastructure/connections/redis.connection";

import {
  ADMIN_AUTH_CONSTANTS,
} from "@/modules/admin-auth/constants/admin-auth.constants";

import {
  adminAuthRepository,
} from "@/modules/admin-auth/repositories/admin-auth.repository";

import type {
  AuthenticatedAdmin,
  CreateAdminSessionResult,
  VerifiedAdminIdentity,
} from "@/modules/admin-auth/types/admin-auth.types";

const SESSION_CACHE_TTL_SECONDS = 30;

const SESSION_CACHE_PREFIX = "bizkaar:admin:session:";
const ADMIN_SESSION_INDEX_PREFIX = "bizkaar:admin:sessions:";

interface CachedAuthenticatedAdmin {
  session: {
    id: string;
    adminId: string;
    expiresAt: string;
    lastUsedAt: string | null;
    createdAt: string;
  };

  account: {
    id: string;
    accountName: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
    clerkUserId: string;
    createdAt: string;
    updatedAt: string;
  };
}

export class AdminAuthService {
  private hashToken(token: string): string {
    return createHash(
      ADMIN_AUTH_CONSTANTS.TOKEN_HASH_ALGORITHM,
    )
      .update(token)
      .digest("hex");
  }

  private getSessionCacheKey(tokenHash: string): string {
    return `${SESSION_CACHE_PREFIX}${tokenHash}`;
  }

  private getAdminSessionIndexKey(adminId: string): string {
    return `${ADMIN_SESSION_INDEX_PREFIX}${adminId}`;
  }

  private serializeSession(
    result: AuthenticatedAdmin,
  ): CachedAuthenticatedAdmin {
    return {
      session: {
        id: result.session.id,
        adminId: result.session.adminId,
        expiresAt: result.session.expiresAt.toISOString(),
        lastUsedAt:
          result.session.lastUsedAt?.toISOString() ?? null,
        createdAt: result.session.createdAt.toISOString(),
      },

      account: {
        id: result.account.id,
        accountName: result.account.accountName,
        firstName: result.account.firstName,
        lastName: result.account.lastName,
        email: result.account.email,
        phoneNumber: result.account.phoneNumber,
        clerkUserId: result.account.clerkUserId,
        createdAt: result.account.createdAt.toISOString(),
        updatedAt: result.account.updatedAt.toISOString(),
      },
    };
  }

  private deserializeSession(
    cached: string,
  ): AuthenticatedAdmin | null {
    try {
      const parsed = JSON.parse(
        cached,
      ) as CachedAuthenticatedAdmin;

      if (
        !parsed?.session?.id ||
        !parsed?.session?.adminId ||
        !parsed?.account?.id ||
        !parsed?.account?.email ||
        !parsed?.session?.expiresAt
      ) {
        return null;
      }

      const expiresAt = new Date(
        parsed.session.expiresAt,
      );

      if (
        Number.isNaN(expiresAt.getTime()) ||
        expiresAt.getTime() <= Date.now()
      ) {
        return null;
      }

      return {
        session: {
          id: parsed.session.id,
          adminId: parsed.session.adminId,
          expiresAt,
          lastUsedAt: parsed.session.lastUsedAt
            ? new Date(parsed.session.lastUsedAt)
            : null,
          createdAt: new Date(
            parsed.session.createdAt,
          ),
        },

        account: {
          id: parsed.account.id,
          accountName: parsed.account.accountName,
          firstName: parsed.account.firstName,
          lastName: parsed.account.lastName,
          email: parsed.account.email,
          phoneNumber: parsed.account.phoneNumber,
          clerkUserId: parsed.account.clerkUserId,
          createdAt: new Date(
            parsed.account.createdAt,
          ),
          updatedAt: new Date(
            parsed.account.updatedAt,
          ),
        },
      };
    } catch {
      return null;
    }
  }

  /**
   * Writes a validated session into Redis.
   *
   * Redis is an optimization only. A Redis failure must
   * never prevent PostgreSQL authentication from working.
   */
  private async cacheAuthenticatedSession(
    tokenHash: string,
    result: AuthenticatedAdmin,
  ): Promise<void> {
    try {
      await redisConnection.initialize();

      const redis = redisConnection.getClient();

      const remainingLifetime = Math.floor(
        (
          result.session.expiresAt.getTime() -
          Date.now()
        ) / 1000,
      );

      const ttl = Math.min(
        SESSION_CACHE_TTL_SECONDS,
        remainingLifetime,
      );

      if (ttl <= 0) return;

      const cacheKey = this.getSessionCacheKey(
        tokenHash,
      );

      const indexKey = this.getAdminSessionIndexKey(
        result.account.id,
      );

      const serialized = JSON.stringify(
        this.serializeSession(result),
      );

      await redis.set(
        cacheKey,
        serialized,
        "EX",
        ttl,
      );

      // Maintain an index so signOutAll can invalidate
      // every cached session belonging to this admin.
      await redis.sadd(indexKey, cacheKey);

      await redis.expire(
        indexKey,
        ADMIN_AUTH_CONSTANTS.SESSION_TTL_SECONDS,
      );
    } catch (error) {
      console.error(
        "[Admin Auth] Redis session cache write failed:",
        error instanceof Error
          ? error.message
          : "Unknown Redis error",
      );
    }
  }

  /**
   * Removes one cached session.
   */
  private async invalidateSessionCache(
    tokenHash: string,
    adminId?: string,
  ): Promise<void> {
    try {
      await redisConnection.initialize();

      const redis = redisConnection.getClient();

      const cacheKey = this.getSessionCacheKey(
        tokenHash,
      );

      await redis.del(cacheKey);

      if (adminId) {
        await redis.srem(
          this.getAdminSessionIndexKey(adminId),
          cacheKey,
        );
      }
    } catch (error) {
      console.error(
        "[Admin Auth] Redis session invalidation failed:",
        error instanceof Error
          ? error.message
          : "Unknown Redis error",
      );
    }
  }

  /**
   * Removes every cached session belonging to an admin.
   */
  private async invalidateAllSessionCaches(
    adminId: string,
  ): Promise<void> {
    try {
      await redisConnection.initialize();

      const redis = redisConnection.getClient();

      const indexKey = this.getAdminSessionIndexKey(
        adminId,
      );

      const sessionKeys = await redis.smembers(
        indexKey,
      );

      if (sessionKeys.length > 0) {
        await redis.del(...sessionKeys);
      }

      await redis.del(indexKey);
    } catch (error) {
      console.error(
        "[Admin Auth] Redis bulk session invalidation failed:",
        error instanceof Error
          ? error.message
          : "Unknown Redis error",
      );
    }
  }

  /**
   * Called only after Clerk identity has been verified server-side.
   */
  public async signInWithVerifiedIdentity(
    identity: VerifiedAdminIdentity,
    metadata?: {
      ipAddress?: string | null;
      userAgent?: string | null;
    },
  ): Promise<CreateAdminSessionResult | null> {
    if (
      !identity.clerkUserId ||
      !identity.email ||
      identity.emailVerified !== true
    ) {
      return null;
    }

    const account =
      await adminAuthRepository.findOrBindVerifiedAdmin(
        identity,
      );

    if (!account) return null;

    const token = randomBytes(
      ADMIN_AUTH_CONSTANTS.SESSION_TOKEN_BYTES,
    ).toString("base64url");

    const expiresAt = new Date(
      Date.now() +
        ADMIN_AUTH_CONSTANTS.SESSION_TTL_SECONDS * 1000,
    );

    const tokenHash = this.hashToken(token);

    const session = await adminAuthRepository.createSession({
      adminId: account.id,
      tokenHash,
      expiresAt,
      ipAddress: metadata?.ipAddress ?? null,
      userAgent: metadata?.userAgent
        ? metadata.userAgent.slice(
            0,
            ADMIN_AUTH_CONSTANTS.MAX_USER_AGENT_LENGTH,
          )
        : null,
    });

    return {
      token,
      expiresAt,
      account,
      session,
    };
  }

  /**
   * Validates a Bizkaar application session.
   *
   * Redis cache hit:
   *   Returns the cached validated session.
   *
   * Redis cache miss or failure:
   *   Falls back to PostgreSQL.
   *
   * PostgreSQL remains authoritative.
   */
  public async authenticateSession(
    token: string,
  ): Promise<AuthenticatedAdmin | null> {
    if (!token || token.length > 256) {
      return null;
    }

    const tokenHash = this.hashToken(token);

    // First attempt: Redis cache.
    try {
      await redisConnection.initialize();

      const redis = redisConnection.getClient();

      const cached = await redis.get(
        this.getSessionCacheKey(tokenHash),
      );

      if (cached) {
        const authenticated =
          this.deserializeSession(cached);

        if (authenticated) {
          return authenticated;
        }

        // Remove malformed or expired cache data.
        await redis.del(
          this.getSessionCacheKey(tokenHash),
        );
      }
    } catch (error) {
      console.error(
        "[Admin Auth] Redis session lookup failed:",
        error instanceof Error
          ? error.message
          : "Unknown Redis error",
      );
    }

    // Redis miss or failure: validate through PostgreSQL.
    const authenticated =
      await adminAuthRepository.findValidSession(
        tokenHash,
      );

    if (!authenticated) {
      return null;
    }

    // Cache the validated result for subsequent requests.
    await this.cacheAuthenticatedSession(
      tokenHash,
      authenticated,
    );

    return authenticated;
  }

  /**
   * Revokes one session in PostgreSQL and invalidates
   * its Redis cache entry.
   */
  public async signOut(token: string): Promise<boolean> {
    if (!token || token.length > 256) {
      return false;
    }

    const tokenHash = this.hashToken(token);

    const revoked =
      await adminAuthRepository.revokeSession(
        tokenHash,
      );

    // Invalidate even if PostgreSQL reports that the
    // session was already revoked.
    await this.invalidateSessionCache(tokenHash);

    return revoked;
  }

  /**
   * Revokes every session belonging to an admin and
   * invalidates the associated Redis cache entries.
   */
  public async signOutAll(
    adminId: string,
  ): Promise<number> {
    if (!adminId) return 0;

    const revokedCount =
      await adminAuthRepository.revokeAllSessions(
        adminId,
      );

    await this.invalidateAllSessionCaches(adminId);

    return revokedCount;
  }
}

export const adminAuthService = new AdminAuthService();