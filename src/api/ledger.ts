import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/** Ledger heads (DSA-Web `server/routes/ledger.ts`): master folders, sub-folders and heads. */

export const LedgerNodeSchema = z.object({
  id: z.number(),
  parent_id: z.number().nullable(),
  node_type: z.enum(['folder', 'head']),
  name: z.string(),
  usage_count: z.number().nullish(),
});
export type LedgerNode = z.infer<typeof LedgerNodeSchema>;

export async function listLedgerNodes(client: ApiClient = getApiClient()): Promise<LedgerNode[]> {
  const response = await client.http.get('/api/ledger');
  return z.object({ nodes: z.array(LedgerNodeSchema) }).parse(response.data).nodes;
}

export async function createLedgerNode(
  body: { parent_id: number | null; node_type: 'folder' | 'head'; name: string },
  client: ApiClient = getApiClient(),
): Promise<LedgerNode> {
  const response = await client.http.post('/api/ledger', body);
  return z.object({ node: LedgerNodeSchema }).parse(response.data).node;
}

export async function renameLedgerNode(
  id: number,
  name: string,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.put(`/api/ledger/${id}`, { name });
}

export async function deleteLedgerNode(
  id: number,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.delete(`/api/ledger/${id}`);
}
