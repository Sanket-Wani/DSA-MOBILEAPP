import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/**
 * Monthly statutory reports (`GET /api/reports/gst`, `/api/reports/tds`). The server computes the
 * rows and the summary totals; the app only displays them.
 */

const text = z
  .string()
  .nullish()
  .transform((v) => v ?? '');
const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => Number(v ?? 0) || 0);

export type ReportParams = { firmId: string; year: string; month: string };

export const GstRecordSchema = z.object({
  invoice_id: z.string(),
  invoice_number: text,
  invoice_date: text,
  trade_legal_name: text,
  gst_no: text,
  taxable_amount: num,
  invoice_gst_amount: num,
  cgst_amount: num,
  sgst_amount: num,
  igst_amount: num,
  gst_received_date: text,
  accounts_gst_amount: num,
  gst_account_name: text,
  gst_status: text,
});
export type GstRecord = z.infer<typeof GstRecordSchema>;

export const GstSummarySchema = z.object({
  totalTaxable: num,
  totalInvoiceGst: num,
  totalCgst: num,
  totalSgst: num,
  totalIgst: num,
  totalCollectedGst: num,
});
export type GstSummary = z.infer<typeof GstSummarySchema>;

export type GstReport = { records: GstRecord[]; summary: GstSummary };

export const TdsRecordSchema = z.object({
  invoice_id: z.string(),
  invoice_number: text,
  invoice_date: text,
  firm_name: text,
  trade_legal_name: text,
  gst_no: text,
  invoice_total: num,
  tds_amount: num,
  tds_recovery_status: text,
});
export type TdsRecord = z.infer<typeof TdsRecordSchema>;

export const TdsSummarySchema = z.object({
  totalTds: num,
  totalRecovered: num,
  totalPending: num,
});
export type TdsSummary = z.infer<typeof TdsSummarySchema>;

export type TdsReport = { records: TdsRecord[]; summary: TdsSummary };

/** One request shape for every monthly report: the server answers `{ records, summary }`. */
async function fetchReport<T, S>(
  path: string,
  params: ReportParams,
  schemas: { record: z.ZodType<T>; summary: z.ZodType<S> },
  client: ApiClient,
): Promise<{ records: T[]; summary: S }> {
  const response = await client.http.get(path, {
    params: { firm_id: params.firmId, year: params.year, month: params.month },
  });
  const parsed = z
    .object({ records: z.array(schemas.record), summary: schemas.summary })
    .parse(response.data);
  return { records: parsed.records as T[], summary: parsed.summary as S };
}

export const getGstReport = (
  params: ReportParams,
  client: ApiClient = getApiClient(),
): Promise<GstReport> =>
  fetchReport(
    '/api/reports/gst',
    params,
    { record: GstRecordSchema, summary: GstSummarySchema },
    client,
  );

export const getTdsReport = (
  params: ReportParams,
  client: ApiClient = getApiClient(),
): Promise<TdsReport> =>
  fetchReport(
    '/api/reports/tds',
    params,
    { record: TdsRecordSchema, summary: TdsSummarySchema },
    client,
  );
