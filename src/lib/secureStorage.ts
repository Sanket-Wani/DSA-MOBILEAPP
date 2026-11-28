import * as SecureStore from 'expo-secure-store';

/**
 * Secure storage infrastructure (audit A10).
 *
 * Tokens and other secrets are stored ONLY through this module, which only uses
 * `expo-secure-store` (Keychain / Keystore). AsyncStorage must never hold secrets.
 */

/** Keys must be alphanumeric plus `.`, `-`, `_` (SecureStore constraint). */
export const SECURE_KEYS = {
  accessToken: 'dsa.auth.accessToken',
  refreshToken: 'dsa.auth.refreshToken',
} as const;

export type SecureKey = (typeof SECURE_KEYS)[keyof typeof SECURE_KEYS];

const OPTIONS: SecureStore.SecureStoreOptions = {
  // Not backed up or migrated to another device; readable only while the device is unlocked.
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export class SecureStorageUnavailableError extends Error {
  constructor() {
    super('Secure storage is not available on this device.');
    this.name = 'SecureStorageUnavailableError';
  }
}

async function ensureAvailable(): Promise<void> {
  if (!(await SecureStore.isAvailableAsync())) throw new SecureStorageUnavailableError();
}

export async function setSecureItem(key: SecureKey, value: string): Promise<void> {
  await ensureAvailable();
  await SecureStore.setItemAsync(key, value, OPTIONS);
}

export async function getSecureItem(key: SecureKey): Promise<string | null> {
  await ensureAvailable();
  return SecureStore.getItemAsync(key, OPTIONS);
}

export async function deleteSecureItem(key: SecureKey): Promise<void> {
  await ensureAvailable();
  await SecureStore.deleteItemAsync(key, OPTIONS);
}

/** Removes every key this app stores. Called by `wipeAll()` on sign-out. */
export async function wipeSecureStorage(): Promise<void> {
  await ensureAvailable();
  await Promise.all(
    (Object.values(SECURE_KEYS) as SecureKey[]).map((key) =>
      SecureStore.deleteItemAsync(key, OPTIONS),
    ),
  );
}
