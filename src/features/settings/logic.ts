import type { SettingsBank, SettingsBankInput } from '@/api/settings';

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

/** Presentation logic of the web's Settings > Banks tab. */

/** Banks the statement importer understands come first. */
export const BANK_NAMES = [...SUPPORTED_BANKS, ...OTHER_BANKS];

export const inUse = (b: SettingsBank) =>
  b.transactions + b.usage.credits + b.usage.ledger + b.usage.commissions > 0;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What still uses the bank (shown as the reason Delete is disabled). */
export function usedByText(b: SettingsBank): string {
  const parts: string[] = [];
  if (b.transactions) parts.push(plural(b.transactions, 'bank transaction', 'bank transactions'));
  if (b.usage.credits) {
    parts.push(`${plural(b.usage.credits, 'payment', 'payments')} in Amount Credited`);
  }
  if (b.usage.ledger) parts.push(plural(b.usage.ledger, 'Accounts entry', 'Accounts entries'));
  if (b.usage.commissions) {
    parts.push(plural(b.usage.commissions, 'sub-commission record', 'sub-commission records'));
  }
  return parts.join(', ');
}

export const typeLabel = (t: string | null | undefined) =>
  t === 'Saving' ? 'Savings' : t === 'CA' ? 'Current' : '';

export type BankForm = {
  account_name: string;
  bank_name: string;
  branch: string;
  account_type: 'CA' | 'Saving';
  ifsc_code: string;
  account_number: string;
  account_holder_name: string;
};
export const EMPTY_BANK: BankForm = {
  account_name: '',
  bank_name: '',
  branch: '',
  account_type: 'CA',
  ifsc_code: '',
  account_number: '',
  account_holder_name: '',
};

export const formOf = (b: SettingsBank): BankForm => ({
  account_name: b.account_name,
  bank_name: b.bank_name,
  branch: b.branch || '',
  account_type: b.account_type === 'Saving' ? 'Saving' : 'CA',
  ifsc_code: b.ifsc_code,
  account_number: b.account_number,
  account_holder_name: b.account_holder_name || '',
});

/** The body sent to the server: the web sends the form with the IFSC trimmed and upper-cased. */
export const bodyOf = (f: BankForm): SettingsBankInput => ({
  ...f,
  ifsc_code: f.ifsc_code.trim().toUpperCase(),
});

/** True when an edit changes the account number or IFSC of a bank that has imported transactions. */
export function identityChanged(edited: SettingsBank | null, f: BankForm): boolean {
  return (
    !!edited &&
    edited.transactions > 0 &&
    (f.account_number.trim() !== edited.account_number ||
      f.ifsc_code.trim().toUpperCase() !== edited.ifsc_code)
  );
}

export const NOTICE_ADDED = 'Bank added. It now appears in Banking and in Amount Credited.';
export const NOTICE_UPDATED = 'Bank updated everywhere it is used.';
export const NOTICE_DELETED = 'Bank deleted.';
