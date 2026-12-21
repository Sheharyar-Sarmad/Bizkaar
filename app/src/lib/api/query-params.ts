
/**
 * BIZKAAR - QUERY PARAMETER UTILITIES
 */

export function getQueryParam(
  params: URLSearchParams,
  key: string,
): string | null {
  const value = params.get(key);
  return value?.trim() || null;
}

export function getQueryParamNumber(
  params: URLSearchParams,
  key: string,
  fallback: number,
): number {
  const value = getQueryParam(params, key);

  if (value === null) return fallback;

  const parsed = Number(value);

  return Number.isSafeInteger(parsed) ? parsed : fallback;
}

export function getQueryParamBoolean(
  params: URLSearchParams,
  key: string,
  fallback = false,
): boolean {
  const value = getQueryParam(params, key);

  if (value === null) return fallback;
  if (value === "true") return true;
  if (value === "false") return false;

  return fallback;
}
