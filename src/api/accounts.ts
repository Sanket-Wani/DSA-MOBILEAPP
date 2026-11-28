import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/** `GET /api/accounts`: one row per invoice with its ledger and receivables inputs. */

const text = z
  .string()
  .nullish()
  .transform((v) => v ?? '');
const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => Number(v ?? 0) || 0);

export const AccountRecordSchema = z.object({
  invoice_id: z.string(),
  invoice_number: text,
  invoice_date: text,
  year: num,
  month: num,
  invoice_taxable_amount: num,
  invoice_total_amount: num,
  invoice_gst_amount: z
    .union([z.number(), z.string()])
    .nullish()
    .transform((v) => (v == null ? undefined : Number(v))),
  firm_id: z.number().nullish(),
  firm_name: text,
  trade_legal_name: text,
  company_name: text,
  client_name: text,
  gst_no: text,
  invoice_tds_rate: z
    .union([z.number(), z.string()])
    .nullish()
    .transform((v) => (v == null ? undefined : Number(v))),
  credits_received: num,
});
export type AccountRecord = z.infer<typeof AccountRecordSchema>;

export async function listAccounts(client: ApiClient = getApiClient()): Promise<AccountRecord[]> {
  const response = await client.http.get('/api/accounts');
  return z.object({ accounts: z.array(AccountRecordSchema) }).parse(response.data).accounts;
}
