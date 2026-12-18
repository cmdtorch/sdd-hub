/** The error body of the Hub APIs: `{ "error": { "code", "message", "field"? } }`; FastAPI's `{ "detail" }` is read too. */
export interface ErrorBody {
  error?: { code?: string; message?: string; field?: string; [key: string]: unknown };
  detail?: unknown;
  [key: string]: unknown;
}

/** Any non-2xx answer of the API. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** The form field the error is about, when the API names one. */
  readonly field?: string;
  /** The parsed response body (or `null` when it was not JSON). */
  readonly body: unknown;

  constructor(status: number, body: unknown, fallbackMessage?: string) {
    const parsed = parseErrorBody(body);
    super(parsed.message ?? fallbackMessage ?? `HTTP ${status}`);
    this.name = new.target.name;
    this.status = status;
    this.code = parsed.code ?? `http_${status}`;
    this.field = parsed.field;
    this.body = body;
  }
}

/** 401: no session, or the session ended (access closed). The page sends the user to sign-in. */
export class UnauthorizedError extends ApiError {}

/** 403: signed in, but not allowed. */
export class ForbiddenError extends ApiError {}

/** 404: no such resource, or one this user may not see. */
export class NotFoundError extends ApiError {}

/** 409: the request conflicts with the current state (taken email, link already open, stale edit). */
export class ConflictError extends ApiError {}

/** The request did not reach the server or no answer came back. */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('Network error', { cause });
    this.name = 'NetworkError';
  }
}

export function errorForStatus(status: number, body: unknown, statusText?: string): ApiError {
  switch (status) {
    case 401:
      return new UnauthorizedError(status, body, statusText);
    case 403:
      return new ForbiddenError(status, body, statusText);
    case 404:
      return new NotFoundError(status, body, statusText);
    case 409:
      return new ConflictError(status, body, statusText);
    default:
      return new ApiError(status, body, statusText);
  }
}

function parseErrorBody(body: unknown): { code?: string; message?: string; field?: string } {
  if (!body || typeof body !== 'object') return {};
  const { error, detail } = body as ErrorBody;
  if (error && typeof error === 'object') {
    return {
      code: typeof error.code === 'string' ? error.code : undefined,
      message: typeof error.message === 'string' ? error.message : undefined,
      field: typeof error.field === 'string' ? error.field : undefined,
    };
  }
  if (typeof detail === 'string') return { message: detail };
  return {};
}
