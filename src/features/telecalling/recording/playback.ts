import { downloadToCache } from '@/lib/pdf';

import type { Recorder } from './types';

export type PlayResult = { ok: true } | { ok: false; message: string };

/** The one call that fetches the audio from the server; a test passes its own. */
export type DownloadFn = (path: string, fileName: string) => Promise<unknown>;

/** The server's recording ids are plain (letters, digits, dashes); anything else is refused, never used in a path. */
const SAFE_ID = /^[A-Za-z0-9-]{1,80}$/;

const FAILED = 'The recording could not be played. Check the connection and try again.';

/**
 * Plays the audio the server holds for a call log: fetches it into the cache and opens it in the phone's
 * own player. Works for a recording uploaded from any phone. Never throws; a failure is a short message.
 */
export async function playServerRecording(
  recorder: Recorder,
  recordingId: string,
  download: DownloadFn = downloadToCache,
): Promise<PlayResult> {
  if (!SAFE_ID.test(recordingId)) return { ok: false, message: FAILED };
  const fileName = `${recordingId}.ogg`;
  try {
    await download(`/api/telecalling/recordings/${recordingId}/audio`, `dsa-audio/${fileName}`);
    return recorder.openDownloadedRecording(fileName)
      ? { ok: true }
      : { ok: false, message: FAILED };
  } catch {
    return { ok: false, message: FAILED };
  }
}
