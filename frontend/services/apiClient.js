const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export class ApiError extends Error {
  constructor(message, status, errorCode = "API_ERROR", errors = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorCode = errorCode;
    this.errors = errors;
  }
}

export function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== false) {
      searchParams.set(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : "";
}

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, headers = {}, params } = options;
  const query = params ? buildQueryString(params) : "";
  const url = `${API_BASE_URL}${path}${query}`;

  const config = {
    method,
    credentials: "include",
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  };

  let response;
  try {
    response = await fetch(url, config);
  } catch {
    throw new ApiError(
      "Unable to reach the TeamFlow API server. Please ensure the backend is running.",
      0,
      "NETWORK_ERROR"
    );
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  }

  if (!response.ok) {
    const message =
      (data && data.detail) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(
      message,
      response.status,
      data?.error_code || "HTTP_ERROR",
      data?.errors || null
    );
  }

  return data;
}

