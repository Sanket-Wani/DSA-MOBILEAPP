import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/**
 * File notes: what is written on a file's notepad (documents, queries, Sanction status,
 * disbursements). The web keeps them on the server, one JSON value per file and key, so the web
 * and the app show the same notes:
 *
 * - `GET /api/file-notes?file_ids=a,b` -> `{ notes: { <fileId>: { <key>: <value> } } }`
 * - `PUT /api/file-notes/<fileId>/<key>` with `{ data: <value> }`
 *
 * Keys: `documents`, `disbursement`, `sanction`, and `queries:<PD|Legal|Valuation|Login|Sanction|Final>`.
 * (The endpoints are on the deployed web backend; they are not in the DSA-Web copy checked out
 * beside this project, which is older.) The server stores whatever it is given, so every value is
 * validated here and anything that does not fit is dropped instead of shown.
 */

export const StageQueryDataSchema = z.object({
  items: z.array(
    z.object({ text: z.string(), done: z.boolean(), docNeeded: z.boolean().optional() }),
  ),
  completed: z.boolean(),
  amount: z.string().optional(),
});

export const DocCollectionSchema = z.object({
  people: z.array(z.object({ id: z.number(), name: z.string(), docs: z.array(z.boolean()) })),
  nextId: z.number(),
  loan: z.array(z.boolean()),
});

export const DisbursementSchema = z.object({
  sanction: z.number().nullable().optional(),
  locked: z.boolean(),
  entries: z.array(z.object({ id: z.string(), date: z.string(), amount: z.number() })),
});

export const SanctionStatusSchema = z.object({
  selected: z.string(),
  reasons: z.record(z.string(), z.string()),
  files: z.record(z.string(), z.string()),
});

/** Raw notes by file id, then key. Values are unchecked until `noteSync` validates them. */
export type FileNotes = Record<string, Record<string, unknown>>;

export async function fetchFileNotes(
  ids: readonly string[],
  client: ApiClient = getApiClient(),
): Promise<FileNotes> {
  if (ids.length === 0) return {};
  const response = await client.http.get('/api/file-notes', {
    params: { file_ids: ids.join(',') },
  });
  return (
    z
      .object({ notes: z.record(z.string(), z.record(z.string(), z.unknown())).optional() })
      .parse(response.data).notes ?? {}
  );
}

export async function saveFileNote(
  fileId: string,
  key: string,
  data: unknown,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.put(
    `/api/file-notes/${encodeURIComponent(fileId)}/${encodeURIComponent(key)}`,
    { data },
  );
}
