import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import { assertSecureBaseUrl, createApiClient, TIMEOUTS, type ApiClientHooks } from '@/api/client';
import { AppError } from '@/api/errors';
import { checkHealth } from '@/api/health';

type Handler = (config: InternalAxiosRequestConfig) => Promise<AxiosResponse>;

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown): AxiosResponse {
  return { status, data, statusText: '', headers: {}, config };
}

function reject(config: InternalAxiosRequestConfig, status: number, data: unknown): never {
  throw new AxiosError(
    'failed',
    'ERR_BAD_RESPONSE',
    config,
    undefined,
    respond(config, status, data),
  );
}

function client(handler: Handler, hooks: ApiClientHooks = {}) {
  return createApiClient({
    baseURL: 'https://api.example.test',
    env: 'staging',
    adapter: handler,
    ...hooks,
  });
}

describe('assertSecureBaseUrl', () => {
  it('allows http only in development', () => {
    expect(() => assertSecureBaseUrl('http://localhost:5001', 'development')).not.toThrow();
    expect(() => assertSecureBaseUrl('http://api.example.test', 'staging')).toThrow(AppError);
    expect(() => assertSecureBaseUrl('http://api.example.test', 'production')).toThrow(AppError);
    expect(() => assertSecureBaseUrl('https://api.example.test', 'production')).not.toThrow();
  });
});

describe('createApiClient', () => {
  it('refuses a non-HTTPS URL outside development', () => {
    expect(() =>
      createApiClient({ baseURL: 'http://api.example.test', env: 'production' }),
    ).toThrow(AppError);
  });

  it('uses the default timeout and JSON accept header', async () => {
    let seen: InternalAxiosRequestConfig | undefined;
    const api = client(async (config) => {
      seen = config;
      return respond(config, 200, {});
    });
    await api.http.get('/api/x');
    expect(seen?.timeout).toBe(TIMEOUTS.default);
    expect(seen?.baseURL).toBe('https://api.example.test');
    expect(seen?.headers.get('Accept')).toBe('application/json');
  });

  it('adds the Bearer token only when a token is available', async () => {
    let token: string | null = null;
    const seen: unknown[] = [];
    const api = client(
      async (config) => {
        seen.push(config.headers.get('Authorization'));
        return respond(config, 200, {});
      },
      { getAccessToken: () => token },
    );
    await api.http.get('/a');
    token = 'abc';
    await api.http.get('/b');
    expect(seen).toEqual([undefined, 'Bearer abc']);
  });

  it('rejects with AppError for failures', async () => {
    const api = client(async (config) => reject(config, 500, { error: 'SQL boom' }));
    await expect(api.http.get('/x')).rejects.toMatchObject({
      name: 'AppError',
      kind: 'server',
      message: 'Something went wrong on the server. Please try again.',
    });
  });

  it('calls the 401 hook once and resolves with the retried response', async () => {
    let calls = 0;
    const onUnauthorized = jest.fn(async ({ retry }: { retry: () => Promise<AxiosResponse> }) =>
      retry(),
    );
    const api = client(
      async (config) => {
        calls += 1;
        if (calls === 1) reject(config, 401, { error: 'expired' });
        return respond(config, 200, { ok: true });
      },
      { onUnauthorized },
    );
    const res = await api.http.get('/secure');
    expect(res.data).toEqual({ ok: true });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(calls).toBe(2);
  });

  it('does not loop when the retried request is also 401', async () => {
    let calls = 0;
    const onUnauthorized = jest.fn(async ({ retry }: { retry: () => Promise<AxiosResponse> }) =>
      retry(),
    );
    const api = client(
      async (config) => {
        calls += 1;
        return reject(config, 401, { error: 'still no' });
      },
      { onUnauthorized },
    );
    await expect(api.http.get('/secure')).rejects.toMatchObject({ kind: 'auth' });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(calls).toBe(2);
  });

  it('rejects with the AppError when the hook returns nothing', async () => {
    const api = client(async (config) => reject(config, 401, { error: 'expired' }), {
      onUnauthorized: async () => undefined,
    });
    await expect(api.http.get('/secure')).rejects.toMatchObject({ kind: 'auth' });
  });

  it('supports installing hooks after construction', async () => {
    const seen: unknown[] = [];
    const api = client(async (config) => {
      seen.push(config.headers.get('Authorization'));
      return respond(config, 200, {});
    });
    api.setHooks({ getAccessToken: () => 'late' });
    await api.http.get('/x');
    expect(seen).toEqual(['Bearer late']);
  });
});

describe('checkHealth', () => {
  it('is true for a 2xx response', async () => {
    const api = client(async (config) => respond(config, 200, { status: 'ok' }));
    await expect(checkHealth(api)).resolves.toBe(true);
  });

  it('is false for failures', async () => {
    const api = client(async (config) => reject(config, 503, {}));
    await expect(checkHealth(api)).resolves.toBe(false);
  });
});
