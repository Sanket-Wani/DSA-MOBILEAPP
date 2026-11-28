/**
 * Sub-commission arithmetic, copied 1:1 from DSA-Web `src/utils/commission.ts`. NOTE: CLAUDE.md
 * section 7 says the client does not compute commission or TDS; the server sends no values for
 * these, so the owner's "exactly the web" instruction is followed and the conflict is recorded in
 * the module report. Parity tests pin the behaviour.
 */
export type TdsSection = '194C' | '194J';

/** TDS rates by section. 194C = 2%, 194J = 10%. */
export const TDS_SECTION_RATES: Record<TdsSection, number> = { '194C': 2, '194J': 10 };
export const COMMISSION_GST_RATE = 18;

export interface CommissionResult {
  base: number;
  commission: number; // A
  tds: number; // B
  gst: number; // C
  total: number; // D = A - B + C
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Include TDS: % applies to the original Total Value.
 * Exclude TDS: % applies to the net value (Total Value - invoice TDS).
 */
export function computeCommission(
  totalValue: number,
  invoiceTdsRatePct: number,
  pct: number,
  includeTds: boolean,
  section: TdsSection,
  hasGst: boolean,
): CommissionResult {
  const net = r2(totalValue - (totalValue * invoiceTdsRatePct) / 100);
  const base = includeTds ? totalValue : net;
  const commission = r2((base * pct) / 100);
  const tds = r2((commission * TDS_SECTION_RATES[section]) / 100);
  const gst = hasGst ? r2((commission * COMMISSION_GST_RATE) / 100) : 0;
  return { base, commission, tds, gst, total: r2(commission - tds + gst) };
}

export const SECTION_LABEL: Record<TdsSection, string> = {
  '194J': 'Consultancy (194J)',
  '194C': 'Commission (194C)',
};
export const PAYMENT_MODES = ['UPI', 'RTGS', 'Cheque'] as const;
/** Every commission shows at least this many payment entries. */
export const DEFAULT_PAYMENT_ROWS = 3;
