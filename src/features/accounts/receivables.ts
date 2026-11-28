import type { AccountRecord } from '@/api/accounts';

/**
 * Receivables status of an invoice, copied 1:1 from DSA-Web `utils/receivables.ts` and
 * `Accounts.tsx` (the server sends the inputs, not the status). NOTE: CLAUDE.md section 7 says the
 * client must not compute receivable allocation; there is no server-provided status, so the owner
 * accepted mirroring the web. Parity tests pin the behaviour; replace with a server value if one
 * is ever added.
 */

export type PaymentStatus = 'red' | 'yellow' | 'green';
export type RecordStatus = 'Pending' | 'Partial' | 'Complete';

const r2 = (n: number) => Math.round(n * 100) / 100;
const statusOf = (got: number, due: number): PaymentStatus =>
  got <= 0 ? 'red' : got + 0.005 >= due ? 'green' : 'yellow';

/** Allocation order: net Total Value -> TDS (shown, never consumed) -> GST. */
export function computeReceivables(
  totalValue: number,
  gst: number,
  tdsRatePct: number,
  received: number,
) {
  const tds = r2((totalValue * tdsRatePct) / 100);
  const netValue = r2(totalValue - tds);
  const valueReceived = r2(Math.min(received, netValue));
  const tdsVisible = netValue > 0 && received + 0.005 >= netValue;
  const gstReceived = r2(Math.min(Math.max(received - netValue, 0), gst));
  return {
    totalValue,
    gst,
    billTotal: r2(totalValue + gst),
    tds,
    netValue,
    received,
    valueReceived,
    tdsVisible,
    gstReceived,
    excess: r2(Math.max(received - netValue - gst, 0)),
    valueStatus: statusOf(valueReceived, netValue),
    gstStatus: statusOf(gstReceived, gst),
  };
}

/** Status of one amount received against what is due (the remarks chips). */
export const statusFor = statusOf;

/** The row status shown on the Accounts list. */
export function recordStatus(acc: AccountRecord): RecordStatus {
  const taxable = acc.invoice_taxable_amount;
  const gst =
    acc.invoice_gst_amount !== undefined
      ? acc.invoice_gst_amount
      : acc.invoice_total_amount - taxable;
  const rc = computeReceivables(taxable, gst, acc.invoice_tds_rate ?? 2, acc.credits_received);
  if (rc.received <= 0) return 'Pending';
  return rc.valueStatus === 'green' && rc.gstStatus === 'green' ? 'Complete' : 'Partial';
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const yearMonthLabel = (acc: AccountRecord) =>
  acc.month ? `${MONTHS[acc.month - 1]} ${acc.year}` : `${acc.year}`;

/** Search over firm, company, trade name, client, GSTIN, invoice number, year and month name. */
export function filterAccounts(accounts: AccountRecord[], search: string, firmId: string) {
  const q = search.toLowerCase().trim();
  return accounts.filter((acc) => {
    if (firmId !== 'All' && String(acc.firm_id) !== firmId) return false;
    if (!q) return true;
    const month = acc.month ? (MONTHS[acc.month - 1] ?? '').toLowerCase() : '';
    return (
      acc.firm_name.toLowerCase().includes(q) ||
      acc.company_name.toLowerCase().includes(q) ||
      acc.trade_legal_name.toLowerCase().includes(q) ||
      acc.client_name.toLowerCase().includes(q) ||
      acc.gst_no.toLowerCase().includes(q) ||
      acc.invoice_number.toLowerCase().includes(q) ||
      String(acc.year).includes(q) ||
      month.includes(q)
    );
  });
}

export const isRegisteredGstin = (gst: string) => !!gst && gst !== 'URP' && gst !== 'Unregistered';
