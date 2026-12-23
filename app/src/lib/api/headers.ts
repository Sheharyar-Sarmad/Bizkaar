import "server-only";

import { timingSafeEqual } from "node:crypto";

/**
 * BIZKAAR - HTTP HEADERS
 */

export const HTTP_HEADERS = {
  ACCEPT: "Accept",
  AUTHORIZATION: "Authorization",
  CONTENT_TYPE: "Content-Type",
  CONTENT_LENGTH: "Content-Length",
  CACHE_CONTROL: "Cache-Control",
  ETAG: "ETag",
  IF_NONE_MATCH: "If-None-Match",
  RETRY_AFTER: "Retry-After",
  X_REQUEST_ID: "X-Request-ID",
  X_CORRELATION_ID: "X-Correlation-ID",
} as const;

export type HttpHeaderName =
  (typeof HTTP_HEADERS)[keyof typeof HTTP_HEADERS];

/**
 * Constant-time comparison of two secret strings.
 */
export function constantTimeEquals(
  supplied: string,
  expected: string,
): boolean {
  const suppliedBuffer = Buffer.from(supplied, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");

  if (suppliedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(suppliedBuffer, expectedBuffer);
}

/**
 * Extracts a Bearer token from an Authorization header value.
 */
export function readBearerToken(
  authorization: string | null,
): string | null {
  if (!authorization) {
    return null;
  }

  const match = /^Bearer\s+(\S+)$/i.exec(authorization.trim());

  return match?.[1] ?? null;
}