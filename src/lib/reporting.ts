/**
 * Vendor-neutral logging and error reporting (audit A18; the reporting tool itself is deferred).
 *
 * Everything passes through `scrub` first, so tokens, passwords and auth headers never reach a
 * log line or a future reporting backend. A vendor SDK can be plugged in with `setReporter`.
 */

const REDACTED = '[REDACTED]';
const SENSITIVE_KEY =
  /token|password|passwd|secret|authorization|cookie|api[-_]?key|otp|phone|mobile|msisdn/i;
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;

export function scrub(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[TRUNCATED]';
  if (typeof value === 'string') return value.replace(BEARER, `Bearer ${REDACTED}`);
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Error) {
    return { name: value.name, message: scrub(value.message, depth + 1) };
  }
  if (Array.isArray(value)) return value.map((item) => scrub(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : scrub(inner, depth + 1);
  }
  return out;
}

export interface Reporter {
  captureException(error: unknown, context?: Record<string, unknown>): void;
  captureMessage(message: string, context?: Record<string, unknown>): void;
}

/** Default reporter: scrubbed console output in development only; silent otherwise. */
export const consoleReporter: Reporter = {
  captureException(error, context) {
    if (__DEV__) console.error('[reporter]', scrub(error), context ? scrub(context) : '');
  },
  captureMessage(message, context) {
    if (__DEV__) console.warn('[reporter]', scrub(message), context ? scrub(context) : '');
  },
};

let current: Reporter = consoleReporter;

export function setReporter(reporter: Reporter): void {
  current = reporter;
}

export const reporter: Reporter = {
  captureException: (error, context) =>
    current.captureException(scrub(error), scrubContext(context)),
  captureMessage: (message, context) =>
    current.captureMessage(String(scrub(message)), scrubContext(context)),
};

function scrubContext(context?: Record<string, unknown>): Record<string, unknown> | undefined {
  return context ? (scrub(context) as Record<string, unknown>) : undefined;
}

export const log = {
  debug: (...args: unknown[]) => __DEV__ && console.debug(...args.map((a) => scrub(a))),
  info: (...args: unknown[]) => __DEV__ && console.info(...args.map((a) => scrub(a))),
  warn: (...args: unknown[]) => console.warn(...args.map((a) => scrub(a))),
  error: (...args: unknown[]) => console.error(...args.map((a) => scrub(a))),
};
