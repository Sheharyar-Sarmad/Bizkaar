import "client-only";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");

if (!APP_URL) {
  throw new Error(
    "NEXT_PUBLIC_APP_URL is not configured."
  );
}

export const API_BASE_URL = `${APP_URL}/api/v1`;

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: BodyInit | null;
  params?: Record<string, string | number | boolean | null | undefined>;
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly data?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

function buildUrl(
  endpoint: string,
  params?: ApiRequestOptions["params"]
): string {
  const normalizedEndpoint = endpoint.replace(/^\/+/, "");

  const url = new URL(
    `${API_BASE_URL}/${normalizedEndpoint}`
  );

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    });
  }

  return url.toString();
}

async function parseResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type");

  const data = contentType?.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : `API request failed with status ${response.status}`;

    throw new ApiClientError(
      message,
      response.status,
      data
    );
  }

  return data as T;
}

async function request<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { params, headers, ...requestOptions } = options;

  const response = await fetch(buildUrl(endpoint, params), {
    ...requestOptions,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...headers,
    },
  });

  return parseResponse<T>(response);
}

export const apiClient = {
  get<T>(endpoint: string, options?: ApiRequestOptions) {
    return request<T>(endpoint, {
      ...options,
      method: "GET",
    });
  },

  post<T>(
    endpoint: string,
    body?: BodyInit | null,
    options?: ApiRequestOptions
  ) {
    return request<T>(endpoint, {
      ...options,
      method: "POST",
      body,
    });
  },

  patch<T>(
    endpoint: string,
    body?: BodyInit | null,
    options?: ApiRequestOptions
  ) {
    return request<T>(endpoint, {
      ...options,
      method: "PATCH",
      body,
    });
  },

  put<T>(
    endpoint: string,
    body?: BodyInit | null,
    options?: ApiRequestOptions
  ) {
    return request<T>(endpoint, {
      ...options,
      method: "PUT",
      body,
    });
  },

  delete<T>(endpoint: string, options?: ApiRequestOptions) {
    return request<T>(endpoint, {
      ...options,
      method: "DELETE",
    });
  },
};