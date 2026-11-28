import axios from 'axios';

/**
 * Single error type for everything the data layer can fail with (audit A18, 07 §9).
 *
 * The backend answers `{ "error": string }` and, for files/invoices validation, also
 * `{ "errors": string[] }`. 5xx bodies may contain raw `err.message` text (audit R-18), so server
 * errors NEVER surface the server's text; 409/422 bodies are preserved for domain messages.
 */

export type AppErrorKind =
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'auth' // 401
  | 'forbidden' // 403
  | 'notFound' // 404
  | 'conflict' // 409
  | 'validation' // 400 / 422
  | 'server' // 5xx
  | 'config'
  | 'unknown';

export const GENERIC_SERVER_MESSAGE = 'Something went wrong on the server. Please try again.';
export const NETWORK_MESSAGE =
  'Cannot reach the server. Check your internet connection and that the server is running, then try again.';
export const TIMEOUT_MESSAGE = 'The request took too long. Please try again.';

export class AppError extends Error {
  readonly kind: AppErrorKind;
  readonly status: number | undefined;
  /** Field/validation messages from `errors[]`, when present. */
  readonly details: string[] | undefined;
  /** Parsed response body, preserved for 409/422 so callers can show domain-specific results. */
  readonly body: unknown;

  constructor(init: {
    kind: AppErrorKind;
    message: string;
    status?: number | undefined;
    details?: string[] | undefined;
    body?: unknown;
  }) {
    super(init.message);
    this.name = 'AppError';
    this.kind = init.kind;
    this.status = init.status;
    this.details = init.details;
    this.body = init.body;
  }

  /** Whether retrying the same request could plausibly succeed. */
  get retryable(): boolean {
    return this.kind === 'network' || this.kind === 'timeout' || this.kind === 'server';
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function readMessage(body: unknown): string | undefined {
  if (isRecord(body) && typeof body.error === 'string' && body.error.trim()) return body.error;
  return undefined;
}

function readDetails(body: unknown): string[] | undefined {
  if (isRecord(body) && Array.isArray(body.errors)) {
    const items = body.errors.filter((e): e is string => typeof e === 'string');
    return items.length ? items : undefined;
  }
  return undefined;
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  if (axios.isAxiosError(error)) {
    if (error.code === 'ERR_CANCELED') {
      return new AppError({ kind: 'cancelled', message: 'Request cancelled.' });
    }
    const response = error.response;
    if (!response) {
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return new AppError({ kind: 'timeout', message: TIMEOUT_MESSAGE });
      }
      return new AppError({ kind: 'network', message: NETWORK_MESSAGE });
    }

    const { status, data } = response;
    const serverMessage = readMessage(data);
    const details = readDetails(data);

    if (status >= 500) {
      return new AppError({ kind: 'server', message: GENERIC_SERVER_MESSAGE, status });
    }
    switch (status) {
      case 401:
        return new AppError({
          kind: 'auth',
          status,
          message: serverMessage ?? 'Your session has expired. Please sign in again.',
        });
      case 403:
        return new AppError({
          kind: 'forbidden',
          status,
          message: serverMessage ?? 'You do not have permission to do that.',
        });
      case 404:
        return new AppError({
          kind: 'notFound',
          status,
          message: serverMessage ?? 'That item could not be found.',
        });
      case 409:
        return new AppError({
          kind: 'conflict',
          status,
          message: serverMessage ?? 'This conflicts with existing data.',
          details,
          body: data,
        });
      default:
        return new AppError({
          kind: 'validation',
          status,
          message: serverMessage ?? 'The request could not be processed.',
          details,
          body: status === 422 ? data : undefined,
        });
    }
  }

  // The text of an unexpected error may be internal, so it is never shown.
  return new AppError({ kind: 'unknown', message: 'Something went wrong.' });
}
