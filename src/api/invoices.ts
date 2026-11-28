import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/**
 * Invoice endpoints (DSA-Web `server/routes/invoices.ts`). The server issues invoice numbers and
 * computes GST; the app only sends the web's payload and displays what comes back.
 */

const text = z
  .string()
  .nullish()
  .transform((v) => v ?? '');
const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => Number(v ?? 0) || 0);

export const InvoiceSchema = z.object({
  id: z.string(),
  invoice_number: z.string(),
  file_id: text,
  firm_id: z.number(),
  invoice_date: z.string(),
  reverse_charge: num,
  amount: num,
  cgst_amount: num,
  sgst_amount: num,
  igst_amount: num,
  total_amount: num,
  firm_name_snapshot: text,
  client_company_snapshot: text,
  client_name_snapshot: text,
});
export type Invoice = z.infer<typeof InvoiceSchema>;

/** The file as `lookup` returns it: the buyer and case details the invoice is built from. */
export const InvoiceFileSchema = z.object({
  id: z.string(),
  source: text,
  sanction_loan_amount: num,
  company_name: text,
  client_name: text,
  client_email: text,
  gst_no: text,
  product_name: text,
  code: text,
});
export type InvoiceFile = z.infer<typeof InvoiceFileSchema>;

export type InvoiceFileLookup = { file: InvoiceFile; suggestedDisbursementAmount: number };

export type CreateInvoicePayload = {
  firm_id: number;
  file_id: string;
  loan_account_no: string;
  mcf_no: string;
  disbursement_amount: number;
  sac: string;
  amount: number;
  invoice_date: string;
  reverse_charge: boolean;
};

export async function listInvoices(client: ApiClient = getApiClient()): Promise<Invoice[]> {
  const response = await client.http.get('/api/invoices');
  return z.object({ invoices: z.array(InvoiceSchema) }).parse(response.data).invoices;
}

export async function lookupInvoiceFile(
  fileId: string,
  client: ApiClient = getApiClient(),
): Promise<InvoiceFileLookup> {
  const response = await client.http.get(`/api/invoices/lookup/${encodeURIComponent(fileId)}`);
  const parsed = z
    .object({ file: InvoiceFileSchema, suggestedDisbursementAmount: num })
    .parse(response.data);
  return { file: parsed.file, suggestedDisbursementAmount: parsed.suggestedDisbursementAmount };
}

export async function createInvoice(
  payload: CreateInvoicePayload,
  client: ApiClient = getApiClient(),
): Promise<Invoice> {
  const response = await client.http.post('/api/invoices', payload);
  return z.object({ invoice: InvoiceSchema }).parse(response.data).invoice;
}

export const invoicePdfPath = (id: string) => `/api/invoices/${encodeURIComponent(id)}/pdf`;
