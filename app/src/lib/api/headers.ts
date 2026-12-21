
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
