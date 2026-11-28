import { z } from 'zod';

import type { UploadPart } from './compliance';
import { getApiClient, TIMEOUTS, type ApiClient } from './client';

/**
 * Invoice remarks (receipts against an invoice) and sub-commission, from DSA-Web
 * `server/routes/invoices.ts` (`/:id/remarks`, `/:id/credits`, `/credits/:id`) and
 * `server/routes/commissions.ts`. The server stores the entries; the screens show the web's sums.
 */

const text = z
  .string()
  .nullish()
  .transform((v) => v ?? '');
const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => Number(v ?? 0) || 0);

export const RemarksInvoiceSchema = z.object({
  id: z.string(),
  invoice_number: text,
  invoice_date: text,
  client_company_snapshot: text,
  amount: num,
  cgst_amount: num,
  sgst_amount: num,
  igst_amount: num,
  total_amount: num,
  tds_rate: num,
});
export type RemarksInvoice = z.infer<typeof RemarksInvoiceSchema>;

const CreditMatchSchema = z.object({
  bank_name: text,
  account_last4: text,
  transaction_date: text,
  credit: num,
});
export type CreditMatch = z.infer<typeof CreditMatchSchema>;

export const CreditSchema = z.object({
  id: z.number(),
  amount: num,
  credit_date: text,
  bank_account_id: z.number().nullish(),
  ref_code: z.string().nullish(),
  match: CreditMatchSchema.nullish(),
  warning: z.string().nullish(),
});
export type Credit = z.infer<typeof CreditSchema>;

export const ReceivingAccountSchema = z.object({
  id: z.number(),
  account_name: text,
  bank_name: text,
  account_number: text,
});
export type ReceivingAccount = z.infer<typeof ReceivingAccountSchema>;

export async function getRemarks(
  invoiceId: string,
  client: ApiClient = getApiClient(),
): Promise<{ invoice: RemarksInvoice; credits: Credit[] }> {
  const response = await client.http.get(`/api/invoices/${invoiceId}/remarks`);
  return z
    .object({ invoice: RemarksInvoiceSchema, credits: z.array(CreditSchema) })
    .parse(response.data);
}

export async function listReceivingAccounts(
  client: ApiClient = getApiClient(),
): Promise<ReceivingAccount[]> {
  const response = await client.http.get('/api/receiving-accounts');
  return z.object({ accounts: z.array(ReceivingAccountSchema) }).parse(response.data).accounts;
}

export type CreditBody = {
  amount: number;
  credit_date: string;
  bank_account_id: number | null;
  ref_code: string;
};

const CreditResponse = z.object({ credit: CreditSchema });

export async function createCredit(
  invoiceId: string,
  body: CreditBody,
  client: ApiClient = getApiClient(),
): Promise<Credit> {
  const response = await client.http.post(`/api/invoices/${invoiceId}/credits`, body);
  return CreditResponse.parse(response.data).credit;
}

export async function updateCredit(
  id: number,
  body: CreditBody,
  client: ApiClient = getApiClient(),
): Promise<Credit> {
  const response = await client.http.put(`/api/invoices/credits/${id}`, body);
  return CreditResponse.parse(response.data).credit;
}

export async function deleteCredit(id: number, client: ApiClient = getApiClient()): Promise<void> {
  await client.http.delete(`/api/invoices/credits/${id}`);
}

// ----- Sub-commission -----

export const PaymentSchema = z.object({
  id: z.number(),
  commission_id: z.number(),
  payment_date: z.string().nullish(),
  amount: num,
  payment_mode: text,
  bank_account_id: z.number().nullish(),
  remark: text,
});
export type CommissionPayment = z.infer<typeof PaymentSchema>;

export const CommissionSchema = z.object({
  id: z.number(),
  recipient_id: z.number().nullish(),
  paid_to_name: text,
  paid_to_pan: text,
  paid_to_gst: text,
  commission_pct: num,
  include_tds: z.union([z.boolean(), z.number()]).transform(Boolean),
  tds_section: z.enum(['194C', '194J']),
  file_name: z.string().nullish(),
  payments: z.array(PaymentSchema),
});
export type Commission = z.infer<typeof CommissionSchema>;

export const RecipientSchema = z.object({
  id: z.number(),
  name: text,
  pan: text,
  gst_no: text,
});
export type Recipient = z.infer<typeof RecipientSchema>;

const CommissionResponse = z.object({ commission: CommissionSchema });

export async function listCommissions(
  invoiceId: string,
  client: ApiClient = getApiClient(),
): Promise<Commission[]> {
  const response = await client.http.get(`/api/commissions/invoice/${invoiceId}`);
  return z.object({ commissions: z.array(CommissionSchema) }).parse(response.data).commissions;
}

export async function listRecipients(client: ApiClient = getApiClient()): Promise<Recipient[]> {
  const response = await client.http.get('/api/commissions/recipients');
  return z.object({ recipients: z.array(RecipientSchema) }).parse(response.data).recipients;
}

export async function createRecipient(
  body: { name: string; pan: string; gst_no: string },
  client: ApiClient = getApiClient(),
): Promise<Recipient> {
  const response = await client.http.post('/api/commissions/recipients', body);
  return z.object({ recipient: RecipientSchema }).parse(response.data).recipient;
}

export async function createCommission(
  invoiceId: string,
  client: ApiClient = getApiClient(),
): Promise<Commission> {
  const response = await client.http.post(`/api/commissions/invoice/${invoiceId}`, {});
  return CommissionResponse.parse(response.data).commission;
}

export type CommissionPatch = Partial<{
  recipient_id: number | null;
  commission_pct: number;
  include_tds: boolean;
  tds_section: '194C' | '194J';
}>;

export async function updateCommission(
  id: number,
  patch: CommissionPatch,
  client: ApiClient = getApiClient(),
): Promise<Commission> {
  const response = await client.http.put(`/api/commissions/${id}`, patch);
  return CommissionResponse.parse(response.data).commission;
}

export async function deleteCommission(
  id: number,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.delete(`/api/commissions/${id}`);
}

export type PaymentPatch = Partial<{
  payment_date: string | null;
  amount: number;
  payment_mode: string;
  bank_account_id: number | null;
  remark: string;
}>;

const PaymentResponse = z.object({ payment: PaymentSchema });

export async function createPayment(
  commissionId: number,
  client: ApiClient = getApiClient(),
): Promise<CommissionPayment> {
  const response = await client.http.post(`/api/commissions/${commissionId}/payments`, {});
  return PaymentResponse.parse(response.data).payment;
}

export async function updatePayment(
  id: number,
  patch: PaymentPatch,
  client: ApiClient = getApiClient(),
): Promise<CommissionPayment> {
  const response = await client.http.put(`/api/commissions/payments/${id}`, patch);
  return PaymentResponse.parse(response.data).payment;
}

export async function deletePayment(id: number, client: ApiClient = getApiClient()): Promise<void> {
  await client.http.delete(`/api/commissions/payments/${id}`);
}

/** The commission invoice the owner uploaded for an entry (PDF, PNG or JPG, at most 10 MB). */
export async function uploadCommissionFile(
  id: number,
  file: UploadPart,
  client: ApiClient = getApiClient(),
): Promise<Commission> {
  const form = new FormData();
  form.append('file', file as unknown as Blob);
  const response = await client.http.post(`/api/commissions/${id}/file`, form, {
    timeout: TIMEOUTS.upload,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return CommissionResponse.parse(response.data).commission;
}

export async function deleteCommissionFile(
  id: number,
  client: ApiClient = getApiClient(),
): Promise<Commission> {
  const response = await client.http.delete(`/api/commissions/${id}/file`);
  return CommissionResponse.parse(response.data).commission;
}

export const commissionFilePath = (id: number) => `/api/commissions/${id}/file`;
