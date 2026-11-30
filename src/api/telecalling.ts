import { z } from 'zod';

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
