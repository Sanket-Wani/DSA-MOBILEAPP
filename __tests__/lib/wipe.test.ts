import * as SecureStore from 'expo-secure-store';

import { clearWipeHandlersForTests, onWipe, wipeAll } from '@/lib/wipe';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
  clearWipeHandlersForTests();
  jest.clearAllMocks();
});

describe('wipeAll', () => {
  it('runs registered handlers and wipes secure storage', async () => {
    const handler = jest.fn();
    onWipe(handler);
    const { failures } = await wipeAll();
    expect(handler).toHaveBeenCalledTimes(1);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
    expect(failures).toEqual([]);
  });

  it('keeps going when a handler fails and reports the failure', async () => {
    const boom = new Error('boom');
    const after = jest.fn();
    onWipe(() => {
      throw boom;
    });
    onWipe(after);
    const { failures } = await wipeAll();
    expect(after).toHaveBeenCalled();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
    expect(failures).toEqual([boom]);
  });

  it('supports unregistering', async () => {
    const handler = jest.fn();
    const off = onWipe(handler);
    off();
    await wipeAll();
    expect(handler).not.toHaveBeenCalled();
  });
});
