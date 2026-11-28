import { z } from 'zod';

import { getApiClient, type ApiClient } from './client';

/**
 * SAC tax rates and the server's GST calculation (`POST /api/tax-rates/calculate`). The app never
 * computes GST itself: the server applies the statutory rule (same-state client: CGST + SGST,
 * otherwise IGST; reverse charge: no GST).
 */

export const TaxRateSchema = z.object({
  sac_code: z.string(),
  gst_rate: z.number(),
  description: z
    .string()
    .nullish()
    .transform((v) => v ?? ''),
});
export type TaxRate = z.infer<typeof TaxRateSchema>;

export const TaxCalculationSchema = z.object({
  taxableAmount: z.number(),
  sacCode: z.string(),
  gstRate: z.number(),
  isInterState: z.boolean(),
  cgstRate: z.number(),
  cgstAmount: z.number(),
  sgstRate: z.number(),
  sgstAmount: z.number(),
  igstRate: z.number(),
  igstAmount: z.number(),
  totalTax: z.number(),
  totalAmount: z.number(),
});
export type TaxCalculation = z.infer<typeof TaxCalculationSchema>;

export type TaxCalculationParams = {
  amount: number;
  sac: string;
  firmId: number;
  clientGstin: string;
  reverseCharge: boolean;
};

export async function listTaxRates(client: ApiClient = getApiClient()): Promise<TaxRate[]> {
  const response = await client.http.get('/api/tax-rates');
  return z.object({ taxRates: z.array(TaxRateSchema) }).parse(response.data).taxRates;
}

export async function calculateTax(
  params: TaxCalculationParams,
  client: ApiClient = getApiClient(),
): Promise<TaxCalculation> {
  const response = await client.http.post('/api/tax-rates/calculate', {
    amount: params.amount,
    sac: params.sac,
    firm_id: params.firmId,
    client_gstin: params.clientGstin,
    reverse_charge: params.reverseCharge,
  });
  return z.object({ calculation: TaxCalculationSchema }).parse(response.data).calculation;
}
