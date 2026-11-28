import Constants from 'expo-constants';
import { z } from 'zod';

/**
 * Typed runtime configuration (audit A21). Only EXPO_PUBLIC_ENV and EXPO_PUBLIC_API_URL are read.
 * Both are embedded in the bundle at build time, so neither may ever hold a secret.
 */

export const APP_ENVS = ['development', 'staging', 'production'] as const;
export type AppEnv = (typeof APP_ENVS)[number];

/** Default backend for local development (backend PORT default is 5001, audit 09 §4). */
export const DEFAULT_DEV_API_URL = 'http://localhost:5001';
export const DEV_API_PORT = 5001;

/**
 * Development default for a phone: the backend runs on the same computer as Metro, and Metro's host
 * (`192.168.x.x:8081`) is that computer's address, whereas `localhost` on a phone is the phone
 * itself. Returns the host without its port, or undefined when it is not usable.
 */
export function devHostFromHostUri(hostUri: string | null | undefined): string | undefined {
  const host = hostUri?.split('/')[0]?.replace(/:\d+$/, '').trim();
  return host && /^[\w.-]+$/.test(host) && host !== 'localhost' && host !== '127.0.0.1'
    ? host
    : undefined;
}

export type AppConfig = {
  env: AppEnv;
  /** Base URL without a trailing slash. */
  apiUrl: string;
  isProduction: boolean;
  /** Non-production builds show the environment label (audit 16 §7). */
  showEnvLabel: boolean;
};

export type ConfigResult = { ok: true; config: AppConfig } | { ok: false; error: string };

export type RawConfig = {
  env?: string | undefined;
  apiUrl?: string | undefined;
  /** True only while running a development bundle; permits defaulting the env and API URL. */
  isDevRuntime?: boolean | undefined;
  /** Metro host, used only for the development default URL (see `devHostFromHostUri`). */
  devHost?: string | undefined;
};

const EnvSchema = z.enum(APP_ENVS);

/**
 * `scheme://host[:port][/path]` with no credentials (`@`), query or fragment. Deliberately does not
 * use `URL`, whose React Native implementation is incomplete.
 */
const URL_PATTERN = /^(https?):\/\/([^\s/?#@]+)(\/[^\s?#]*)?$/i;

export function parseConfig(raw: RawConfig): ConfigResult {
  const isDevRuntime = raw.isDevRuntime ?? false;

  const envValue = raw.env?.trim() ? raw.env.trim() : isDevRuntime ? 'development' : undefined;
  if (envValue === undefined) {
    return {
      ok: false,
      error: 'EXPO_PUBLIC_ENV is not set. Expected: development, staging or production.',
    };
  }
  const envParsed = EnvSchema.safeParse(envValue);
  if (!envParsed.success) {
    return {
      ok: false,
      error: `EXPO_PUBLIC_ENV has an invalid value "${envValue}". Expected: ${APP_ENVS.join(', ')}.`,
    };
  }
  const env = envParsed.data;

  const urlValue = raw.apiUrl?.trim()
    ? raw.apiUrl.trim()
    : env === 'development'
      ? raw.devHost
        ? `http://${raw.devHost}:${DEV_API_PORT}`
        : DEFAULT_DEV_API_URL
      : undefined;
  if (urlValue === undefined) {
    return { ok: false, error: `EXPO_PUBLIC_API_URL is not set for the ${env} environment.` };
  }

  const match = URL_PATTERN.exec(urlValue);
  if (!match) {
    return {
      ok: false,
      error:
        'EXPO_PUBLIC_API_URL must be an http(s) URL without credentials, query string or fragment.',
    };
  }
  const protocol = (match[1] ?? '').toLowerCase();
  if (protocol !== 'https' && env !== 'development') {
    return {
      ok: false,
      error: `EXPO_PUBLIC_API_URL must use https in the ${env} environment (cleartext is only allowed in development).`,
    };
  }

  const apiUrl = urlValue.replace(/\/+$/, '');
  return {
    ok: true,
    config: { env, apiUrl, isProduction: env === 'production', showEnvLabel: env !== 'production' },
  };
}

let cached: ConfigResult | undefined;

/**
 * Reads the build-time environment. `process.env.EXPO_PUBLIC_*` must be referenced literally so
 * Metro can inline the values.
 */
export function getConfigResult(): ConfigResult {
  cached ??= parseConfig({
    env: process.env.EXPO_PUBLIC_ENV,
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
    isDevRuntime: __DEV__,
    devHost: devHostFromHostUri(Constants.expoConfig?.hostUri),
  });
  return cached;
}

/** Returns the configuration or throws if it is invalid. Use `getConfigResult` in UI code. */
export function getConfig(): AppConfig {
  const result = getConfigResult();
  if (!result.ok) throw new Error(result.error);
  return result.config;
}

/** Test helper: clears the memoised result. */
export function resetConfigForTests(): void {
  cached = undefined;
}
