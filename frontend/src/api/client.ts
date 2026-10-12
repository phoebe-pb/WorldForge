export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000/api";

// A slow backend (cold start, large world) must still deliver its result, so requests
// only give up once the backend has clearly hung rather than after a few seconds.
const REQUEST_TIMEOUT_MS = 120000;

export class ApiRequestError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export function formatApiError(detail: unknown, fallback: string) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => item?.msg ?? item?.message)
      .filter(Boolean)
      .join(". ");
  }
  return fallback;
}

export async function requestApi<T = unknown>(
  path: string,
  token: string,
  options: RequestInit = {},
  onUnauthorized?: (message: string) => void,
) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: {
        ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiRequestError(`The backend did not respond while requesting ${path}. Please start the backend and try again.`);
    }
    throw new ApiRequestError(`Could not connect to the backend while requesting ${path}. Please start the backend and try again.`);
  } finally {
    window.clearTimeout(timeoutId);
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) {
      const sessionMessage = "Your session has expired. Please log in again.";
      onUnauthorized?.(sessionMessage);
      throw new ApiRequestError(sessionMessage, response.status);
    }
    const detail = await response.json().catch(() => ({}));
    throw new ApiRequestError(formatApiError(detail.detail, response.statusText), response.status);
  }
  if (response.status === 204) return null as T;
  return response.json() as Promise<T>;
}

export async function requestApiBlob(
  path: string,
  token: string,
  options: RequestInit = {},
  onUnauthorized?: (message: string) => void,
) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error(`The image request for ${path} timed out.`);
    }
    throw new Error(`Could not load the requested image resource.`);
  } finally {
    window.clearTimeout(timeoutId);
  }
  if (!response.ok) {
    if (response.status === 401) {
      const sessionMessage = "Your session has expired. Please log in again.";
      onUnauthorized?.(sessionMessage);
      throw new Error(sessionMessage);
    }
    const detail = await response.json().catch(() => ({}));
    throw new Error(formatApiError(detail.detail, response.statusText));
  }
  return response.blob();
}
