import type { BankAccount, BankTransaction, NewBankAccount } from '@/api/banking';

/** Banking presentation logic, ported 1:1 from DSA-Web `Banking.tsx` / `BankingTransactions.tsx`. */

export type MonthStatus = 'complete' | 'partially_complete' | 'fully_incomplete' | 'unuploaded';
export type MonthDetails = { status: MonthStatus; total: number; filled: number; progress: number };

export const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** The web's bank list: the four statement banks first, then the others, then "Other". */
export const SUPPORTED_BANKS = ['Axis Bank', 'Bank of Baroda', 'HDFC Bank', 'ICICI Bank'];
export const OTHER_BANKS = [
  'AU Small Finance Bank',
  'Bandhan Bank',
  'Bank of India',
  'Canara Bank',
  'Central Bank of India',
  'Federal Bank',
  'IDFC FIRST Bank',
  'Indian Bank',
  'Indian Overseas Bank',
  'IndusInd Bank',
  'Kotak Mahindra Bank',
  'Punjab National Bank',
  'RBL Bank',
  'Standard Chartered Bank',
  'State Bank of India',
  'Union Bank of India',
  'Yes Bank',
];
export const OTHER_BANK_VALUE = 'Other';

export const ACCOUNT_TYPES = [
  { value: 'CA', label: 'Current' },
  { value: 'Saving', label: 'Saving' },
] as const;
export const accountTypeLabel = (t: string) => (t === 'CA' ? 'Current' : 'Saving');

/** Calendar years offered: two back, this year, next year. */
export function yearOptions(date = new Date()): string[] {
  const y = date.getFullYear();
  return [y - 2, y - 1, y, y + 1].map(String);
}

export function isFutureMonth(year: number, month: number, date = new Date()): boolean {
  const cy = date.getFullYear();
  const cm = date.getMonth() + 1;
  return year > cy || (year === cy && month > cm);
}

/** The status of one account in one calendar month (server-provided; an old string form too). */
export function monthDetails(acc: BankAccount, year: number, month: number): MonthDetails {
  const statuses = acc.monthly_statuses ?? {};
  const val = statuses[`${year}-${String(month).padStart(2, '0')}`] ?? statuses[`${year}-${month}`];
  if (!val) return { status: 'unuploaded', total: 0, filled: 0, progress: 0 };
  if (typeof val === 'string') {
    return {
      status: val as MonthStatus,
      total: val === 'unuploaded' ? 0 : 1,
      filled: val === 'complete' ? 1 : 0,
      progress: val === 'complete' ? 100 : 0,
    };
  }
  return { ...val, status: val.status as MonthStatus };
}

/** The holder tabs: every holder name, from the holder list and the accounts, sorted. */
export function holderTabs(holders: { name: string }[], accounts: BankAccount[]): string[] {
  const names = [
    ...holders.map((h) => h.name.trim()),
    ...accounts.map((a) => a.account_holder_name.trim()).filter(Boolean),
  ];
  return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b));
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const accountsOfHolder = (accounts: BankAccount[], holder: string) =>
  holder === 'all' ? accounts : accounts.filter((a) => same(a.account_holder_name, holder));

export type NewBankForm = {
  bankName: string;
  customBankName: string;
  branch: string;
  accountType: 'CA' | 'Saving';
  ifsc: string;
  accountNumber: string;
  holder: string;
};
export const EMPTY_BANK_FORM: NewBankForm = {
  bankName: '',
  customBankName: '',
  branch: '',
  accountType: 'CA',
  ifsc: '',
  accountNumber: '',
  holder: '',
};

/** The web's checks, in the same order and with the same messages; the server checks again. */
export function validateBankForm(
  f: NewBankForm,
): { ok: true; body: NewBankAccount } | { ok: false; message: string } {
  const bank = f.bankName === OTHER_BANK_VALUE ? f.customBankName.trim() : f.bankName.trim();
  if (!bank) {
    return {
      ok: false,
      message:
        f.bankName === OTHER_BANK_VALUE ? 'Please specify Bank Name.' : 'Please select Bank Name.',
    };
  }
  if (!f.branch.trim()) return { ok: false, message: 'Please enter Bank Branch.' };
  const ifsc = f.ifsc.trim().toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
    return {
      ok: false,
      message: 'Invalid IFSC Code format. Must be 11 characters (e.g. HDFC0000240).',
    };
  }
  const acc = f.accountNumber.trim();
  if (!acc) return { ok: false, message: 'Please enter Account Number.' };
  if (!/^[0-9A-Za-z]{6,25}$/.test(acc)) {
    return {
      ok: false,
      message: 'Account Number must contain between 6 and 25 alphanumeric characters.',
    };
  }
  if (!f.holder.trim()) return { ok: false, message: 'Please enter Account Holder Name.' };
  return {
    ok: true,
    body: {
      bank_name: bank,
      branch: f.branch.trim(),
      account_type: f.accountType,
      ifsc_code: ifsc,
      account_number: acc,
      account_holder_name: f.holder.trim(),
    },
  };
}

/** "2026-04" -> "2026 Apr". */
export function formatMonthDisplay(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m);
  if (!y || !m || !(idx >= 1 && idx <= 12)) return ym;
  return `${Number(y)} ${MONTH_ABBR[idx - 1]}`;
}

/** Transaction date "2026-04-17" -> "2026 Apr" (the web shows the month only). */
export function formatDisplayDate(d: string): string {
  const [y, m] = d.split('-');
  const idx = Number(m);
  if (d.split('-').length === 3 && y?.length === 4 && idx >= 1 && idx <= 12) {
    return `${y} ${MONTH_ABBR[idx - 1]}`;
  }
  return d;
}

/** Plain Indian-grouped number with two decimals, no currency symbol. */
export const formatAmount = (n: number) =>
  n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * The summary tiles of a month. NOTE: summed here as in the web; CLAUDE.md section 7 says the
 * client does not aggregate, but the server sends no totals. Recorded in the module report.
 */
export function transactionTotals(txns: BankTransaction[]) {
  return {
    count: txns.length,
    debits: txns.reduce((s, t) => s + (t.debit || 0), 0),
    credits: txns.reduce((s, t) => s + (t.credit || 0), 0),
    latestBalance: txns.length ? (txns[txns.length - 1]?.balance ?? 0) : 0,
  };
}

export const ymOf = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;

/** "2026-04-17" -> "2026 Apr 17" (invoice picker). */
export function formatInvoiceDate(iso: string): string {
  const [y, m, d] = (iso || '').split('-');
  return d ? `${y} ${MONTH_ABBR[Number(m) - 1]} ${Number(d)}` : iso;
}
