export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api";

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
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) {
      const sessionMessage = "Your session has expired. Please log in again.";
      onUnauthorized?.(sessionMessage);
      throw new Error(sessionMessage);
    }
    const detail = await response.json().catch(() => ({}));
    throw new Error(formatApiError(detail.detail, response.statusText));
  }
  if (response.status === 204) return null as T;
  return response.json() as Promise<T>;
}
