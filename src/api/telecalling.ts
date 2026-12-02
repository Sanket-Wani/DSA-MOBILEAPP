import { z } from 'zod';

import type { UploadPart } from '@/lib/upload';

import { getApiClient, type ApiClient } from './client';

/**
 * Telecalling on the server, shared by every device that uses it (the mobile app and the web):
 *
 * - `GET  /api/telecalling`                    -> `{ rev, leads, logs }`  everything now
 * - `GET  /api/telecalling/changes?since=&wait=` -> same shape: what changed after `rev` (a long
 *   poll: the server holds the request until something changes, or `wait` seconds pass)
 * - `POST /api/telecalling/sync`               -> `{ rev }`  write a batch of changes
 *
 * `rev` is a counter the server bumps on every write. Deleted rows come back flagged `deleted`.
 */

export const LeadWireSchema = z.object({
  id: z.string(),
  name: z.string(),
  phone: z.string(),
  status: z.string(),
  call_duration: z.number().default(0),
  disposition: z.string().default(''),
  notes: z.string().default(''),
  sort: z.number().default(0),
  deleted: z.boolean().default(false),
});
export type LeadWire = z.infer<typeof LeadWireSchema>;

export const LogWireSchema = z.object({
  id: z.string(),
  lead_id: z.string(),
  called_at: z.string(),
  duration: z.number().default(0),
  disposition: z.string().default(''),
  notes: z.string().default(''),
  /** The audio of this call on the server, once the phone has uploaded it. */
  recording: z
    .object({ id: z.string(), duration_sec: z.number().nullable(), size_bytes: z.number() })
    .nullish(),
  deleted: z.boolean().default(false),
});
export type LogWire = z.infer<typeof LogWireSchema>;

const ChangesSchema = z.object({
  rev: z.number(),
  leads: z.array(LeadWireSchema),
  logs: z.array(LogWireSchema),
});
export type TelecallingChanges = z.infer<typeof ChangesSchema>;

/** What the app sends: leads and logs to write, and ids to delete. */
export type PushBatch = {
  leads?: Omit<LeadWire, 'deleted'>[];
  logs?: Omit<LogWire, 'deleted'>[];
  deleteLeadIds?: string[];
  deleteLogIds?: string[];
};

/** A long poll waits this long on the server, so the HTTP timeout is longer. */
export const LONG_POLL_SECONDS = 20;
const LONG_POLL_TIMEOUT_MS = (LONG_POLL_SECONDS + 15) * 1000;

export async function fetchTelecalling(
  client: ApiClient = getApiClient(),
): Promise<TelecallingChanges> {
  const response = await client.http.get('/api/telecalling');
  return ChangesSchema.parse(response.data);
}

export async function fetchTelecallingChanges(
  since: number,
  signal?: AbortSignal,
  client: ApiClient = getApiClient(),
): Promise<TelecallingChanges> {
  const response = await client.http.get('/api/telecalling/changes', {
    params: { since, wait: LONG_POLL_SECONDS },
    timeout: LONG_POLL_TIMEOUT_MS,
    ...(signal ? { signal } : {}),
  });
  return ChangesSchema.parse(response.data);
}

export async function pushTelecalling(
  batch: PushBatch,
  client: ApiClient = getApiClient(),
): Promise<number> {
  const response = await client.http.post('/api/telecalling/sync', batch);
  return z.object({ rev: z.number() }).parse(response.data).rev;
}

/** What the server needs to know about one recording; no phone number, ever. */
export type RecordingUpload = {
  /** The lead the call was placed for (it must already be on the server). */
  leadId: string;
  /** The phone's saved file name: the server stores one recording per key, so a retry is safe. */
  clientKey: string;
  startedAtMs: number;
  /** Whole seconds; left out when not known (never sent as 0). */
  durationSec: number | null;
};

const RECORDING_UPLOAD_TIMEOUT_MS = 120_000;

/**
 * POST /api/telecalling/recordings (multipart). 201 for a new recording, 200 for one already held; both are
 * success. The server ties the audio to the lead's call log by lead and time.
 */
export async function uploadRecording(
  file: UploadPart,
  info: RecordingUpload,
  client: ApiClient = getApiClient(),
): Promise<void> {
  const form = new FormData();
  form.append('file', file as unknown as Blob);
  form.append('lead_id', info.leadId);
  form.append('client_key', info.clientKey);
  form.append('started_at', String(info.startedAtMs));
  if (info.durationSec !== null) form.append('duration_sec', String(info.durationSec));
  await client.http.post('/api/telecalling/recordings', form, {
    timeout: RECORDING_UPLOAD_TIMEOUT_MS,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}

const RecordingPolicySchema = z.object({
  retention_months: z.number(),
  /** The cutoff the SERVER computed: a recording whose call started before it is expired. */
  delete_before: z.string(),
});
export type RecordingPolicy = { retentionMonths: number; deleteBeforeMs: number };

/** How long recordings are kept, as the server says (GET /api/telecalling/recordings/policy). */
export async function fetchRecordingPolicy(
  client: ApiClient = getApiClient(),
): Promise<RecordingPolicy> {
  const response = await client.http.get('/api/telecalling/recordings/policy');
  const body = RecordingPolicySchema.parse(response.data);
  const deleteBeforeMs = Date.parse(body.delete_before);
  if (!Number.isFinite(deleteBeforeMs)) throw new Error('The server sent no valid cutoff date.');
  return { retentionMonths: body.retention_months, deleteBeforeMs };
}
