import { fetchRecordingPolicy, type RecordingPolicy } from '@/api/telecalling';

import type { Recorder } from './types';

/** The one call that reads the server's retention policy; a test passes its own. */
export type PolicyFn = () => Promise<RecordingPolicy>;

/**
 * Keeps the phone's saved recordings to the server's retention period. The server decides: it sends the exact
 * cutoff, and the phone only deletes recordings whose call started before it (no month arithmetic and no default
 * number here). The last cutoff read is remembered on the phone, and nothing is deleted until one has been read
 * at least once. If the server cannot be reached the remembered cutoff is applied; it only ever moves forward.
 * Never throws. Resolves with how many recordings were deleted.
 */
export async function refreshRetention(
  recorder: Recorder,
  readPolicy: PolicyFn = fetchRecordingPolicy,
): Promise<number> {
  let cutoffMs: number | null = null;
  try {
    cutoffMs = (await readPolicy()).deleteBeforeMs;
  } catch {
    // Unreachable (or an old server without the route): the remembered cutoff, if any, still applies.
  }
  try {
    return recorder.applyRetention(cutoffMs);
  } catch {
    return 0;
  }
}
