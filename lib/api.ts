export class ApiError extends Error {
  readonly status: number;
  readonly fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function toApiError(response: Response): Promise<ApiError> {
  let message = `Request failed with status ${response.status}`;
  let fields: Record<string, string> | undefined;
  try {
    const body: unknown = await response.json();
    if (isRecord(body) && typeof body.error === "string") {
      message = body.error;
    }
    if (isRecord(body) && isRecord(body.fields)) {
      fields = body.fields as Record<string, string>;
    }
  } catch {
    // Body was not JSON; keep the fallback message.
  }
  return new ApiError(message, response.status, fields);
}

// Client-side fetch helper for /api/*: parses JSON, throws an ApiError with
// the API's message on a non-OK response, and passes success payloads
// (including { warning: true, ... }) through to the caller.
export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
