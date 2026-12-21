
import type { HttpStatusCode } from "./status.code";

/**
 * BIZKAAR - API ERROR RESPONSE
 */

export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  statusCode: HttpStatusCode;
  timestamp: string;
  errors?: ApiErrorDetail[];
}

export function errorResponse(
  message: string,
  statusCode: HttpStatusCode,
  errors?: ApiErrorDetail[],
): ApiErrorResponse {
  return {
    success: false,
    message,
    statusCode,
    timestamp: new Date().toISOString(),
    ...(errors !== undefined && { errors }),
  };
}
