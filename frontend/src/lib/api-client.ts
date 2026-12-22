export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type ApiRequestOptions<TBody = undefined> = Omit<RequestInit, "body"> & {
  body?: TBody;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getErrorMessage(payload: unknown, status: number): string {
  if (isRecord(payload) && typeof payload.detail === "string") {
    return payload.detail;
  }

  if (isRecord(payload) && Array.isArray(payload.detail)) {
    const messages = payload.detail.flatMap((item) =>
      isRecord(item) && typeof item.msg === "string" ? [item.msg] : [],
    );
    if (messages.length > 0) {
      return messages.join(" ");
    }
  }

  return `The request failed (${status}).`;
}

async function getResponseErrorMessage(response: Response): Promise<string> {
  const body = await response.text();
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("json")) {
    try {
      const payload: unknown = JSON.parse(body);
      return getErrorMessage(payload, response.status);
    } catch (error: unknown) {
      if (!(error instanceof SyntaxError)) {
        throw error;
      }
    }
  }

  if (contentType.startsWith("text/plain") && body.trim()) {
    return body.trim();
  }

  return `The request failed (${response.status}).`;
}

export async function apiRequest<TResponse, TBody = undefined>(
  path: string,
  options: ApiRequestOptions<TBody> = {},
): Promise<TResponse> {
  if (!path.startsWith("/")) {
    throw new TypeError("API paths must start with '/'.");
  }

  const { body, headers: requestHeaders, ...requestOptions } = options;
  const headers = new Headers(requestHeaders);
  headers.set("Accept", "application/json");
  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api${path}`, {
    ...requestOptions,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    credentials: "same-origin",
    headers,
  });

  if (!response.ok) {
    throw new ApiError(await getResponseErrorMessage(response), response.status);
  }

  if (response.status === 204) {
    return undefined as TResponse;
  }

  const payload: unknown = await response.json();
  return payload as TResponse;
}

export function apiGet<TResponse>(path: string, options?: Omit<RequestInit, "body">) {
  return apiRequest<TResponse>(path, { ...options, method: "GET" });
}

export function apiPost<TResponse, TBody>(path: string, body: TBody) {
  return apiRequest<TResponse, TBody>(path, { method: "POST", body });
}

export function apiPatch<TResponse, TBody>(path: string, body: TBody) {
  return apiRequest<TResponse, TBody>(path, { method: "PATCH", body });
}

export function apiDelete(path: string) {
  return apiRequest<void>(path, { method: "DELETE" });
}
