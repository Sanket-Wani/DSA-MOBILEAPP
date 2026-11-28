import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/**
 * Profit & Loss statement (`GET /api/pnl?fy=`) and the ledger-folder classification
 * (`PUT /api/pnl/folders/:id`). The server returns the 12 monthly values of every line, grouped as
 * revenue / direct costs / operating expenses / other income, plus memo figures.
 */

const num = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => Number(v ?? 0) || 0);
const months12 = z.array(num);

export type PnlLine = { key: string; label: string; values: number[]; children?: PnlLine[] };

const LineSchema: z.ZodType<PnlLine> = z.lazy(() =>
  z.object({
    key: z.string(),
    label: z.string(),
    values: months12,
    children: z.array(LineSchema).optional(),
  }),
);

export const PNL_CATEGORIES = ['expense', 'income', 'exclude'] as const;
export type PnlCategory = (typeof PNL_CATEGORIES)[number];

export const PnlSchema = z.object({
  fy: z.number(),
  fy_label: z.string(),
  months: z.array(z.string()),
  available_fys: z.array(z.object({ value: z.number(), label: z.string() })),
  revenue: z.array(LineSchema),
  other_income: z.array(LineSchema),
  direct_costs: z.array(LineSchema),
  operating_expenses: z.array(LineSchema),
  uncategorised: z.object({ count: num, debits: months12, credits: months12 }),
  memo: z.object({
    gst_output: months12,
    tds_receivable: months12,
    tds_on_sub_commission: months12,
  }),
  invoice_count: num,
  folders: z.array(
    z.object({ id: z.number(), name: z.string(), category: z.enum(PNL_CATEGORIES) }),
  ),
});
export type PnlData = z.infer<typeof PnlSchema>;

/** The statement for a financial year (the server's current one when `fy` is omitted). */
export async function getPnl(fy?: number, client: ApiClient = getApiClient()): Promise<PnlData> {
  const response = await client.http.get('/api/pnl', { params: fy === undefined ? {} : { fy } });
  return PnlSchema.parse(response.data);
}

/** Classifies a master ledger folder as expense, income or excluded from the P&L. */
export async function setFolderCategory(
  id: number,
  category: PnlCategory,
  client: ApiClient = getApiClient(),
): Promise<void> {
  await client.http.put(`/api/pnl/folders/${id}`, { category });
}
