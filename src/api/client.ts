import axios, {
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';

import { getConfig, type AppEnv } from '@/lib/config';

import { AppError, toAppError } from './errors';

/** Timeouts from audit 07 §4. */
export const TIMEOUTS = { default: 15_000, download: 30_000, upload: 60_000 } as const;

/**
 * Context handed to the 401 handler. S1 (authentication) implements the handler: refresh the
 * token once, then call `retry()`. The foundation only provides the hook and loop protection.
 */
export type UnauthorizedContext = {
  error: AppError;
  request: InternalAxiosRequestConfig;
  retry: () => Promise<AxiosResponse>;
};

export type ApiClientHooks = {
  /** Returns the current access token, or null when signed out. */
  getAccessToken?: () => string | null | undefined | Promise<string | null | undefined>;
  /** Return a response to resolve the original call, or nothing to reject it with the AppError. */
  onUnauthorized?: (ctx: UnauthorizedContext) => Promise<AxiosResponse | undefined>;
};

export type ApiClientOptions = ApiClientHooks & {
  baseURL: string;
  env: AppEnv;
  timeoutMs?: number;
  /** Test seam: replaces the HTTP adapter. */
  adapter?: InternalAxiosRequestConfig['adapter'];
};

type RetryableRequest = InternalAxiosRequestConfig & { _dsaRetried?: boolean };

/** HTTPS is mandatory everywhere except development (audit A22, 07 §12). */
export function assertSecureBaseUrl(baseURL: string, env: AppEnv): void {
  if (env !== 'development' && !/^https:\/\//i.test(baseURL)) {
    throw new AppError({
      kind: 'config',
      message: `Refusing to use a non-HTTPS API URL in the ${env} environment.`,
    });
  }
}

export type ApiClient = {
  http: AxiosInstance;
  /** Replace the hooks after construction (S1 wires these once). */
  setHooks: (hooks: ApiClientHooks) => void;
};

export function createApiClient(options: ApiClientOptions): ApiClient {
  assertSecureBaseUrl(options.baseURL, options.env);

  const hooks: ApiClientHooks = {};
  if (options.getAccessToken) hooks.getAccessToken = options.getAccessToken;
  if (options.onUnauthorized) hooks.onUnauthorized = options.onUnauthorized;

  const http = axios.create({
    baseURL: options.baseURL,
    timeout: options.timeoutMs ?? TIMEOUTS.default,
    headers: { Accept: 'application/json' },
    ...(options.adapter ? { adapter: options.adapter } : {}),
  });

  http.interceptors.request.use(async (config) => {
    const token = await hooks.getAccessToken?.();
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
    return config;
  });

  http.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      const appError = toAppError(error);
      const request = axios.isAxiosError(error)
        ? (error.config as RetryableRequest | undefined)
        : undefined;

      // One attempt only: a retried request that 401s again is rejected, never looped.
      if (appError.kind === 'auth' && request && !request._dsaRetried && hooks.onUnauthorized) {
        request._dsaRetried = true;
        const recovered = await hooks.onUnauthorized({
          error: appError,
          request,
          retry: () => http.request(request),
        });
        if (recovered) return recovered;
      }
      throw appError;
    },
  );

  return {
    http,
    setHooks: (next) => {
      hooks.getAccessToken = next.getAccessToken;
      hooks.onUnauthorized = next.onUnauthorized;
    },
  };
}

let singleton: ApiClient | undefined;

/** The app-wide client, built from validated configuration on first use. */
export function getApiClient(): ApiClient {
  if (!singleton) {
    const config = getConfig();
    singleton = createApiClient({ baseURL: config.apiUrl, env: config.env });
  }
  return singleton;
}

/** Test helper. */
export function resetApiClientForTests(): void {
  singleton = undefined;
}
