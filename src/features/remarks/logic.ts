import type {
  Credit,
  CreditBody,
  CreditMatch,
  ReceivingAccount,
  RemarksInvoice,
} from '@/api/remarks';
import { computeReceivables, statusFor, type PaymentStatus } from '@/features/accounts/receivables';
import { formatDate } from '@/lib/format';

/** Presentation logic of the web's `InvoiceRemarks.tsx`. */

export const inr = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
const r2 = (n: number) => Math.round(n * 100) / 100;

export const STATUS_TEXT: Record<PaymentStatus, string> = {
  red: 'Pending',
  yellow: 'Partial',
  green: 'Received',
};

export type CreditRow = {
  key: string;
  id?: number;
  amount: string;
  credit_date: string;
  bank_account_id: string;
  ref_code: string;
  state?: 'saving' | 'saved' | 'error' | undefined;
  match?: CreditMatch | null;
  warning?: string | null;
  refError?: string | null;
};

export const emptyRow = (key: string, today: string): CreditRow => ({
  key,
  amount: '',
  credit_date: today,
  bank_account_id: '',
  ref_code: '',
});

export const rowOfCredit = (c: Credit): CreditRow => ({
  key: `c${c.id}`,
  id: c.id,
  amount: String(c.amount),
  credit_date: c.credit_date,
  bank_account_id: c.bank_account_id ? String(c.bank_account_id) : '',
  ref_code: c.ref_code || '',
  match: c.match ?? null,
  warning: c.warning ?? null,
});

/** The server body of a credit row, or null while the draft has no positive amount (it stays local). */
export function creditBody(row: CreditRow): CreditBody | null {
  const amount = Number(row.amount);
  if (!(amount > 0)) return null;
  return {
    amount,
    credit_date: row.credit_date,
    bank_account_id: row.bank_account_id ? Number(row.bank_account_id) : null,
    ref_code: row.ref_code.trim(),
  };
}

/** The hint shown with a ref code: the matched bank transaction, or how to link one. */
export function refTitle(r: CreditRow): string {
  if (!r.match) {
    return 'Enter the Ref Code shown in Banking to link this payment to its bank transaction';
  }
  const line = `${r.match.bank_name} ••${r.match.account_last4} · ${formatDate(r.match.transaction_date)} · ${Math.round(r.match.credit).toLocaleString('en-IN')} credited`;
  return r.warning ? `${line}\n${r.warning}` : line;
}

export const bankLabel = (b: ReceivingAccount) =>
  `${b.account_name} (${b.account_number.slice(-4)})`;

export const receivedOf = (rows: CreditRow[]) =>
  rows.reduce((s, r) => s + (Number(r.amount) > 0 ? Number(r.amount) : 0), 0);

/**
 * The billing summary of an invoice for the entered credits: the web's receivables and the GST
 * received shared pro-rata between CGST, SGST and IGST. NOTE: computed here as in the web (see the
 * receivables note in the Accounts module).
 */
export function billingOf(invoice: RemarksInvoice, received: number) {
  const gst = invoice.cgst_amount + invoice.sgst_amount + invoice.igst_amount;
  const rc = computeReceivables(invoice.amount, gst, invoice.tds_rate, received);
  const part = (amt: number) => (gst > 0 ? r2((rc.gstReceived * amt) / gst) : 0);
  const cgstGot = part(invoice.cgst_amount);
  const sgstGot = part(invoice.sgst_amount);
  const igstGot = part(invoice.igst_amount);
  return {
    rc,
    isIgst: invoice.igst_amount > 0,
    chips: {
      igst: { got: igstGot, status: statusFor(igstGot, invoice.igst_amount) },
      sgst: { got: sgstGot, status: statusFor(sgstGot, invoice.sgst_amount) },
      cgst: { got: cgstGot, status: statusFor(cgstGot, invoice.cgst_amount) },
    },
  };
}
