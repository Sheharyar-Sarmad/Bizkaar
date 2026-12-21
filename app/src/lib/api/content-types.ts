
/**
 * BIZKAAR - HTTP CONTENT TYPES
 */

export const CONTENT_TYPES = {
  JSON: "application/json",
  FORM_URLENCODED: "application/x-www-form-urlencoded",
  MULTIPART_FORM_DATA: "multipart/form-data",
  TEXT_PLAIN: "text/plain",
  TEXT_HTML: "text/html",
  TEXT_CSV: "text/csv",
  PDF: "application/pdf",
  OCTET_STREAM: "application/octet-stream",
} as const;

export type ContentType =
  (typeof CONTENT_TYPES)[keyof typeof CONTENT_TYPES];
