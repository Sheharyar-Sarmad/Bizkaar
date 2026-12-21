
import type { HttpStatusCode } from "./status.code";

/**
 * BIZKAAR - API SUCCESS RESPONSE
 */

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  statusCode: HttpStatusCode;
  timestamp: string;
}

export function successResponse<T>(
  data: T,
  message: string,
  statusCode: HttpStatusCode,
): ApiSuccessResponse<T> {
  return {
    success: true,
    message,
    data,
    statusCode,
    timestamp: new Date().toISOString(),
  };
}
