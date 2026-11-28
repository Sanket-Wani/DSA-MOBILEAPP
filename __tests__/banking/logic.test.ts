import type { BankAccount } from '@/api/banking';
import { filterInvoices } from '@/features/banking/InvoicePickerSheet';
import {
  accountsOfHolder,
  formatAmount,
  formatDisplayDate,
  formatInvoiceDate,
  formatMonthDisplay,
  holderTabs,
  isFutureMonth,
  monthDetails,
  transactionTotals,
  validateBankForm,
  yearOptions,
  ymOf,
  EMPTY_BANK_FORM,
} from '@/features/banking/logic';
import {
  ancestorsOf,
  buildTree,
  countHeads,
  deleteMessage,
  matches,
  pathOf,
} from '@/features/banking/ledgerTree';

const account = (over: Partial<BankAccount> = {}): BankAccount => ({
  id: 1,
  bank_name: 'HDFC Bank',
  branch: 'Pune',
  account_type: 'CA',
  ifsc_code: 'HDFC0000240',
  account_number: '50200012345678',
  account_holder_name: 'Vinayak Associates',
  monthly_statuses: null,
  ...over,
});

describe('monthDetails', () => {
  it('reads the zero-padded and the short key, objects and old strings', () => {
    const acc = account({
      monthly_statuses: {
        '2026-04': { status: 'complete', total: 2, filled: 2, progress: 100 },
        '2026-5': { status: 'partially_complete', total: 4, filled: 1, progress: 25 },
        '2026-06': 'complete',
        '2026-07': 'fully_incomplete',
      },
    });
    expect(monthDetails(acc, 2026, 4).status).toBe('complete');
    expect(monthDetails(acc, 2026, 5)).toMatchObject({
      status: 'partially_complete',
      progress: 25,
    });
    expect(monthDetails(acc, 2026, 6)).toMatchObject({ status: 'complete', progress: 100 });
    expect(monthDetails(acc, 2026, 7)).toMatchObject({ status: 'fully_incomplete', progress: 0 });
    expect(monthDetails(acc, 2026, 8)).toEqual({
      status: 'unuploaded',
      total: 0,
      filled: 0,
      progress: 0,
    });
  });
});

describe('dates and years', () => {
  it('flags future months', () => {
    const d = new Date(2026, 10, 27);
    expect(isFutureMonth(2026, 11, d)).toBe(false);
    expect(isFutureMonth(2026, 12, d)).toBe(true);
    expect(isFutureMonth(2027, 1, d)).toBe(true);
    expect(isFutureMonth(2025, 12, d)).toBe(false);
  });
  it('offers two years back to next year', () => {
    expect(yearOptions(new Date(2026, 10, 27))).toEqual(['2024', '2025', '2026', '2027']);
  });
  it('formats months and dates like the web', () => {
    expect(formatMonthDisplay('2026-04')).toBe('2026 Apr');
    expect(formatMonthDisplay('bad')).toBe('bad');
    expect(formatDisplayDate('2026-04-17')).toBe('2026 Apr');
    expect(formatDisplayDate('17/04/2026')).toBe('17/04/2026');
    expect(formatInvoiceDate('2026-04-07')).toBe('2026 Apr 7');
    expect(ymOf(2026, 4)).toBe('2026-04');
  });
  it('formats amounts with Indian grouping and two decimals', () => {
    expect(formatAmount(1234567.5)).toBe('12,34,567.50');
    expect(formatAmount(0)).toBe('0.00');
  });
});

describe('holders', () => {
  const accounts = [
    account({ id: 1, account_holder_name: 'Vinayak Associates' }),
    account({ id: 2, account_holder_name: ' vinayak associates ' }),
    account({ id: 3, account_holder_name: 'Mavin Credits' }),
  ];
  it('lists holders from both sources, sorted and de-duplicated by exact text', () => {
    expect(holderTabs([{ name: 'Zed' }, { name: 'Mavin Credits' }], accounts)).toEqual([
      'Mavin Credits',
      'vinayak associates',
      'Vinayak Associates',
      'Zed',
    ]);
  });
  it('filters accounts ignoring case and spaces', () => {
    expect(accountsOfHolder(accounts, 'all')).toHaveLength(3);
    expect(accountsOfHolder(accounts, 'Vinayak Associates').map((a) => a.id)).toEqual([1, 2]);
  });
});

describe('validateBankForm', () => {
  const ok = {
    ...EMPTY_BANK_FORM,
    bankName: 'HDFC Bank',
    branch: ' Pune ',
    ifsc: 'hdfc0000240',
    accountNumber: ' 50200012345678 ',
    holder: ' Vinayak ',
  };
  const msg = (over: Partial<typeof ok>) => {
    const r = validateBankForm({ ...ok, ...over });
    return r.ok ? null : r.message;
  };
  it('accepts a valid form and cleans the values', () => {
    expect(validateBankForm(ok)).toEqual({
      ok: true,
      body: {
        bank_name: 'HDFC Bank',
        branch: 'Pune',
        account_type: 'CA',
        ifsc_code: 'HDFC0000240',
        account_number: '50200012345678',
        account_holder_name: 'Vinayak',
      },
    });
  });
  it('uses the custom name for Other', () => {
    expect(
      validateBankForm({ ...ok, bankName: 'Other', customBankName: ' Local Bank ' }),
    ).toMatchObject({
      ok: true,
      body: { bank_name: 'Local Bank' },
    });
  });
  it('reports each problem with the web wording', () => {
    expect(msg({ bankName: '' })).toBe('Please select Bank Name.');
    expect(msg({ bankName: 'Other', customBankName: '' })).toBe('Please specify Bank Name.');
    expect(msg({ branch: ' ' })).toBe('Please enter Bank Branch.');
    expect(msg({ ifsc: 'ABC' })).toBe(
      'Invalid IFSC Code format. Must be 11 characters (e.g. HDFC0000240).',
    );
    expect(msg({ accountNumber: '' })).toBe('Please enter Account Number.');
    expect(msg({ accountNumber: '123' })).toBe(
      'Account Number must contain between 6 and 25 alphanumeric characters.',
    );
    expect(msg({ holder: ' ' })).toBe('Please enter Account Holder Name.');
  });
});

describe('transactionTotals', () => {
  it('sums debits and credits and takes the last balance', () => {
    const t = (debit: number, credit: number, balance: number) =>
      ({ debit, credit, balance }) as never;
    expect(transactionTotals([t(100, 0, 900), t(0, 50, 950)])).toEqual({
      count: 2,
      debits: 100,
      credits: 50,
      latestBalance: 950,
    });
    expect(transactionTotals([])).toEqual({ count: 0, debits: 0, credits: 0, latestBalance: 0 });
  });
});

describe('ledger tree', () => {
  const nodes = [
    { id: 1, parent_id: null, node_type: 'folder' as const, name: 'Admin', usage_count: 0 },
    { id: 2, parent_id: 1, node_type: 'folder' as const, name: 'Office', usage_count: 0 },
    { id: 3, parent_id: 2, node_type: 'head' as const, name: 'Rent', usage_count: 4 },
    { id: 4, parent_id: 1, node_type: 'head' as const, name: 'Tea', usage_count: 0 },
  ];
  const { roots, byId } = buildTree(nodes);
  it('builds the tree and paths', () => {
    expect(roots.map((r) => r.name)).toEqual(['Admin']);
    expect(pathOf(byId, 3)).toBe('Admin / Office / Rent');
    expect([...ancestorsOf(byId, 3)].sort()).toEqual([1, 2]);
    expect(ancestorsOf(byId, null).size).toBe(0);
  });
  it('searches through children', () => {
    expect(matches(roots[0]!, 'rent')).toBe(true);
    expect(matches(roots[0]!, 'zzz')).toBe(false);
    expect(matches(roots[0]!, '')).toBe(true);
  });
  it('counts heads and words the delete confirmation', () => {
    expect(countHeads(roots[0]!)).toEqual({ heads: 2, used: 4 });
    expect(deleteMessage(roots[0]!)).toBe(
      'Delete Admin and 2 ledger heads inside it? 4 transactions will lose this ledger head.',
    );
    expect(deleteMessage(byId.get(4)!)).toBe('Delete Tea?');
  });
});

describe('filterInvoices', () => {
  const inv = (n: string, client = 'Acme', loan = 'L1') => ({
    invoice_number: n,
    invoice_date: '2026-04-01',
    client_company_snapshot: client,
    loan_account_no: loan,
    total_amount: 100,
  });
  it('searches number, client and loan account', () => {
    const list = [inv('A-1'), inv('B-2', 'Zeta', 'LN9')];
    expect(filterInvoices(list, 'zeta', false)).toHaveLength(1);
    expect(filterInvoices(list, 'ln9', false)).toHaveLength(1);
    expect(filterInvoices(list, 'a-1', false)).toHaveLength(1);
  });
  it('cuts the plain list at 50 but never the suggestions', () => {
    const many = Array.from({ length: 60 }, (_, i) => inv(`N-${i}`));
    expect(filterInvoices(many, '', false)).toHaveLength(50);
    expect(filterInvoices(many, '', true)).toHaveLength(60);
  });
});
