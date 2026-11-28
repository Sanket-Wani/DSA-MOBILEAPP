import * as fs from 'fs';
import * as path from 'path';

import * as SecureStore from 'expo-secure-store';

import {
  SECURE_KEYS,
  SecureStorageUnavailableError,
  deleteSecureItem,
  getSecureItem,
  setSecureItem,
  wipeSecureStorage,
} from '@/lib/secureStorage';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  isAvailableAsync: jest.fn(),
  setItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const store = SecureStore as jest.Mocked<typeof SecureStore>;

beforeEach(() => {
  jest.resetAllMocks();
  store.isAvailableAsync.mockResolvedValue(true);
});

describe('secureStorage', () => {
  it('stores values with device-only accessibility', async () => {
    await setSecureItem(SECURE_KEYS.accessToken, 'abc');
    expect(store.setItemAsync).toHaveBeenCalledWith('dsa.auth.accessToken', 'abc', {
      keychainAccessible: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    });
  });

  it('reads and deletes values', async () => {
    store.getItemAsync.mockResolvedValue('abc');
    await expect(getSecureItem(SECURE_KEYS.refreshToken)).resolves.toBe('abc');
    await deleteSecureItem(SECURE_KEYS.refreshToken);
    expect(store.deleteItemAsync).toHaveBeenCalledWith('dsa.auth.refreshToken', expect.anything());
  });

  it('wipes every known key', async () => {
    await wipeSecureStorage();
    expect(store.deleteItemAsync).toHaveBeenCalledTimes(Object.keys(SECURE_KEYS).length);
  });

  it('refuses to work when secure storage is unavailable', async () => {
    store.isAvailableAsync.mockResolvedValue(false);
    await expect(setSecureItem(SECURE_KEYS.accessToken, 'x')).rejects.toBeInstanceOf(
      SecureStorageUnavailableError,
    );
    expect(store.setItemAsync).not.toHaveBeenCalled();
  });

  it('uses only valid SecureStore key characters', () => {
    for (const key of Object.values(SECURE_KEYS)) expect(key).toMatch(/^[A-Za-z0-9._-]+$/);
  });

  it('never references AsyncStorage (tokens must not touch it)', () => {
    const source = fs.readFileSync(
      path.join(__dirname, '..', '..', 'src', 'lib', 'secureStorage.ts'),
      'utf8',
    );
    expect(source).not.toMatch(/from ['"]@react-native-async-storage/);
    expect(source).not.toMatch(/require\(['"]@react-native-async-storage/);
  });
});
