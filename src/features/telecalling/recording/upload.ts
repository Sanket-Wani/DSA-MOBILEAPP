import { uploadRecording, type RecordingUpload } from '@/api/telecalling';
import type { UploadPart } from '@/lib/upload';

import { refreshRetention, type PolicyFn } from './retention';
import type { Recorder, RecordingItem } from './types';

/** The one call that sends a recording to the server; a test passes its own. */
export type UploadFn = (file: UploadPart, info: RecordingUpload) => Promise<void>;

const AUDIO_MIME = 'audio/ogg';

/** Whether a failure means the server could not be reached at all (so the rest would fail too). */
const isUnreachable = (error: unknown): boolean => {
  const status = (error as { status?: number } | null)?.status;
  return status === undefined || status >= 500;
};

let running: Promise<number> | null = null;

/**
 * Sends every saved recording the server does not have yet, oldest first, and remembers each one the server
 * accepted so it is never sent again. Safe to call at any time and from anywhere: one run at a time, and a
 * second call while one runs waits for it. Resolves with how many were sent.
 *
 * A recording that fails for its own reason (for example the lead is not on the server yet) stays for the next
 * run and the others carry on; when the server cannot be reached the run stops, as every one would fail.
 */
export function uploadPending(
  recorder: Recorder,
  upload: UploadFn = uploadRecording,
): Promise<number> {
  if (running) return running;
  running = (async () => {
    let sent = 0;
    const waiting = (await recorder.listRecordings())
      .filter((r: RecordingItem) => !r.uploaded && r.leadId !== null)
      .sort((a, b) => a.startedAtMs - b.startedAtMs);
    for (const item of waiting) {
      try {
        await upload(
          { uri: item.uri, name: item.name, type: AUDIO_MIME },
          {
            leadId: item.leadId as string,
            clientKey: item.name,
            startedAtMs: item.startedAtMs,
            durationSec: item.durationSec === null ? null : Math.round(item.durationSec),
          },
        );
        recorder.markRecordingUploaded(item.name);
        sent += 1;
      } catch (error) {
        // 410: the server keeps recordings for a limited time and this one is past it. It is finished with:
        // delete it here and never try again.
        if ((error as { status?: number } | null)?.status === 410) {
          recorder.discardExpiredRecording(item.name);
          continue;
        }
        if (isUnreachable(error)) break;
      }
    }
    return sent;
  })().finally(() => {
    running = null;
  });
  return running;
}

/**
 * What both the screen (after a call ends) and the recordings list (when opened) do: pick up what the
 * recorder holds, then send what the server lacks. Never while a call is running - its recording is not
 * finished. Never throws: a failure only means it is tried again next time. Also keeps the saved recordings to
 * the server's retention period (see retention.ts).
 */
export async function collectAndUpload(
  recorder: Recorder,
  upload: UploadFn = uploadRecording,
  readPolicy?: PolicyFn,
): Promise<void> {
  // First the retention period, so nothing past it is collected or sent; again after the upload run, because
  // the server's cutoff moves forward every day.
  await refreshRetention(recorder, readPolicy);
  try {
    const status = await recorder.status();
    if (status.inCall) return;
    await recorder.collectRecordings();
  } catch {
    // What was saved earlier is still sent below.
  }
  try {
    await uploadPending(recorder, upload);
  } catch {
    // Tried again next time.
  }
  await refreshRetention(recorder, readPolicy);
}
