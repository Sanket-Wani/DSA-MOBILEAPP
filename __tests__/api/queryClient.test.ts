import { AxiosError } from 'axios';

import { AppError } from '@/api/errors';
import { createQueryClient, queryClient, shouldRetry } from '@/lib/queryClient';
import { wipeAll } from '@/lib/wipe';

jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

describe('shouldRetry', () => {
  it('retries transient failures at most twice', () => {
    const network = new AxiosError('x', 'ERR_NETWORK');
    expect(shouldRetry(0, network)).toBe(true);
    expect(shouldRetry(1, network)).toBe(true);
    expect(shouldRetry(2, network)).toBe(false);
  });

  it.each(['auth', 'forbidden', 'notFound', 'conflict', 'validation'] as const)(
    'never retries %s',
    (kind) => {
      expect(shouldRetry(0, new AppError({ kind, message: 'm' }))).toBe(false);
    },
  );
});

describe('query client', () => {
  it('never retries mutations automatically', () => {
    expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
  });

  it('is cleared by the sign-out wipe', async () => {
    queryClient.setQueryData(['x'], { secret: 1 });
    await wipeAll();
    expect(queryClient.getQueryData(['x'])).toBeUndefined();
  });
});
