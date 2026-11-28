import { wipeSecureStorage } from './secureStorage';

/**
 * Sign-out data wipe (audit A10, MVP acceptance #4): sign-out must leave no tokens, cached
 * responses or downloaded files. Subsystems register their own handlers (query cache, PDF cache,
 * ...); `wipeAll` runs them all and the secure-storage wipe. One failing handler never stops the
 * others, and the failures are returned to the caller.
 */

export type WipeHandler = () => void | Promise<void>;

const handlers = new Set<WipeHandler>();

/** Registers a handler. Returns an unregister function. */
export function onWipe(handler: WipeHandler): () => void {
  handlers.add(handler);
  return () => {
    handlers.delete(handler);
  };
}

export async function wipeAll(): Promise<{ failures: unknown[] }> {
  const failures: unknown[] = [];
  const all: WipeHandler[] = [...handlers, wipeSecureStorage];
  for (const handler of all) {
    try {
      await handler();
    } catch (error) {
      failures.push(error);
    }
  }
  return { failures };
}

/** Test helper. */
export function clearWipeHandlersForTests(): void {
  handlers.clear();
}
