import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { toAppError } from '@/api/errors';

import { reporter } from './reporting';
import { onWipe } from './wipe';

/** Retry network/timeout/server failures twice; never retry auth, permission or validation. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < 2 && toAppError(error).retryable;
}

function report(error: unknown, source: string): void {
  const appError = toAppError(error);
  // Expected, user-actionable outcomes are not bugs; only report unexpected failures.
  if (appError.kind === 'server' || appError.kind === 'unknown') {
    reporter.captureException(appError, { source, status: appError.status });
  }
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: (error) => report(error, 'query') }),
    mutationCache: new MutationCache({ onError: (error) => report(error, 'mutation') }),
    defaultOptions: {
      queries: {
        staleTime: 30_000, // lists 30-60 s (audit 07 §4)
        gcTime: 5 * 60_000,
        retry: shouldRetry,
        refetchOnWindowFocus: false, // not meaningful on native
      },
      mutations: { retry: false }, // money-affecting writes are never retried automatically
    },
  });
}

export const queryClient = createQueryClient();

// Sign-out must leave no cached server data (audit A10).
onWipe(() => queryClient.clear());
