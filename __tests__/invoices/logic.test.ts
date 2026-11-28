import type { Invoice } from '@/api/invoices';
import {
  recordStatus,
  computeReceivables,
  filterAccounts,
  yearMonthLabel,
} from '@/features/accounts/receivables';
import {
  filterFiles,
  isInvoiceValid,
  sacDescription,
  suggestedLoanAccount,
  suggestedMcf,
  supplierView,
  toInvoicePayload,
  whole,
  type InvoiceFormValues,
} from '@/features/invoices/invoiceForm';
import {
  NO_FILTERS,
  countText,
  filterInvoices,
  firmOptions,
  hasFilters,
  invoiceGst,
  pageCount,
  pageOf,
} from '@/features/invoices/viewFilters';
import { parseDateInput, toInputDate, todayIso } from '@/lib/dateInput';
import { numberToWordsIndian } from '@/lib/numberToWords';

import { FIRMS } from '../helpers/fakeBackend';

const valid: InvoiceFormValues = {
  fileId: ' 26-HL-0001 ',
  firmId: '1',
  loanAccountNo: ' LN-1 ',
  mcfNo: 'MCF-1',
  disbursementAmount: '750000',
  sac: '997159',
  taxableAmount: '10000',
  invoiceDate: '2026-11-27',
  reverseCharge: false,
};

describe('numberToWordsIndian (parity with the web util)', () => {
  it('matches known outputs', () => {
    expect(numberToWordsIndian(14570)).toBe('Rupees Fourteen Thousand Five Hundred Seventy Only');
    expect(numberToWordsIndian(0)).toBe('Rupees Zero Only');
    expect(numberToWordsIndian(NaN)).toBe('Rupees Zero Only');
    expect(numberToWordsIndian(590000)).toBe('Rupees Five Lakh Ninety Thousand Only');
    expect(numberToWordsIndian(100.5)).toBe('Rupees One Hundred and Fifty Paise Only');
    expect(numberToWordsIndian(12345678)).toBe(
      'Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only',
    );
  });
});

describe('date input', () => {
  it('parses the accepted formats and rejects non-dates', () => {
    expect(parseDateInput('27/11/2026')).toBe('2026-11-27');
    expect(parseDateInput('27 Nov 2026')).toBe('2026-11-27');
    expect(parseDateInput('2026-11-27')).toBe('2026-11-27');
    expect(parseDateInput('31/02/2026')).toBeNull();
    expect(parseDateInput('')).toBeNull();
    expect(toInputDate('2026-11-27')).toBe('27/11/2026');
    expect(toInputDate('x')).toBe('x');
    expect(todayIso(new Date(2026, 10, 7))).toBe('2026-11-07');
  });
});

describe('invoice form rules', () => {
  it('describes the SAC like the web', () => {
    const rates = [{ sac_code: '997159', description: 'Other Financial Services' }];
    expect(sacDescription('997159', rates)).toBe('Other Financial Services');
    expect(sacDescription('998311', rates)).toBe('General Advisory Services and Agent Fees.');
    expect(sacDescription('000000', rates)).toBe(
      'Financial Intermediary Service, Loan Processing Commission and Agent Fees.',
    );
  });

  it('suggests loan account and MCF numbers from the file', () => {
    const f = { id: '26-HL-0001', code: 'C7' } as never;
    expect(suggestedLoanAccount(f)).toBe('LN-C7');
    expect(suggestedMcf(f)).toBe('MCF-260001');
    expect(suggestedLoanAccount({ id: 'ABC', code: '' } as never)).toBe('LN-101');
  });

  it('enables Save only when the web rule holds', () => {
    expect(isInvoiceValid(valid, true)).toBe(true);
    expect(isInvoiceValid(valid, false)).toBe(false); // no tax calculation yet
    for (const patch of [
      { fileId: '' },
      { firmId: '' },
      { loanAccountNo: ' ' },
      { mcfNo: '' },
      { disbursementAmount: '0' },
      { taxableAmount: '' },
      { taxableAmount: '-1' },
      { invoiceDate: '' },
    ]) {
      expect(isInvoiceValid({ ...valid, ...patch }, true)).toBe(false);
    }
  });

  it('builds exactly the web payload (no buyer or case fields)', () => {
    expect(toInvoicePayload(valid)).toEqual({
      firm_id: 1,
      file_id: '26-HL-0001',
      loan_account_no: 'LN-1',
      mcf_no: 'MCF-1',
      disbursement_amount: 750000,
      sac: '997159',
      amount: 10000,
      invoice_date: '2026-11-27',
      reverse_charge: false,
    });
  });

  it('shows the supplier block with the web defaults', () => {
    const mavin = supplierView(FIRMS[0] as never);
    expect(mavin).toMatchObject({
      logo: 'mavin',
      cin: 'CIN U66190PN2025PTC247784',
      gstin: '27AAUCM0275A1ZH',
    });
    expect(mavin.contact).toBe('smeloans@mavincredit.com | www.mavincredit.com');
    const vinayak = supplierView(FIRMS[1] as never);
    expect(vinayak).toMatchObject({ logo: 'vinayak', cin: null });
    expect(vinayak.contact).toBe('contact@vinayakassociates.in | www.vinayakassociates.in');
    // no firm loaded yet: the web's defaults
    expect(supplierView(undefined).bank).toMatchObject({
      bankName: 'HDFC Bank',
      ifsc: 'HDFC0000240',
    });
  });

  it('formats whole rupees and filters approved files', () => {
    expect(whole(1234567.8)).toBe('12,34,568');
    const files = [
      {
        id: '26-A',
        company_name: 'Acme',
        client_name: 'Raj',
        product_name: 'Home Loan',
        bank_name: 'HDFC',
      },
      {
        id: '26-B',
        company_name: 'Zed',
        client_name: 'Sam',
        product_name: 'Car',
        bank_name: 'SBI',
      },
    ];
    expect(filterFiles(files, '')).toHaveLength(2);
    expect(filterFiles(files, 'acme').map((f) => f.id)).toEqual(['26-A']);
    expect(filterFiles(files, 'sbi').map((f) => f.id)).toEqual(['26-B']);
    expect(filterFiles(files, '26-')).toHaveLength(2);
  });
});

describe('View Invoices filtering', () => {
  const inv = (n: number, over: Partial<Invoice> = {}): Invoice => ({
    id: `i${n}`,
    invoice_number: `INV/${String(n).padStart(4, '0')}`,
    file_id: '',
    firm_id: n % 2 ? 1 : 2,
    invoice_date: `2026-11-${String(n).padStart(2, '0')}`,
    reverse_charge: 0,
    amount: 1000,
    cgst_amount: 90,
    sgst_amount: 90,
    igst_amount: 0,
    total_amount: 1180,
    firm_name_snapshot: n % 2 ? 'Mavin Credits' : 'Vinayak Associates',
    client_company_snapshot: `Company ${n}`,
    client_name_snapshot: `Person ${n}`,
    ...over,
  });
  const all = Array.from({ length: 20 }, (_, i) => inv(i + 1));

  it('sorts newest first, by date then invoice number', () => {
    const rows = filterInvoices(
      [inv(1), inv(3), inv(2, { invoice_date: '2026-11-03' })],
      NO_FILTERS,
    );
    expect(rows.map((r) => r.id)).toEqual(['i3', 'i2', 'i1']); // i3 and i2 share a date: number decides
  });

  it('filters by firm, date range and buyer (company or contact)', () => {
    expect(filterInvoices(all, { ...NO_FILTERS, firmId: '1' }).every((i) => i.firm_id === 1)).toBe(
      true,
    );
    expect(
      filterInvoices(all, { ...NO_FILTERS, dateFrom: '2026-11-10', dateTo: '2026-11-12' }),
    ).toHaveLength(3);
    expect(filterInvoices(all, { ...NO_FILTERS, buyer: 'company 7' }).map((i) => i.id)).toEqual([
      'i7',
    ]);
    expect(filterInvoices(all, { ...NO_FILTERS, buyer: 'person 7' }).map((i) => i.id)).toEqual([
      'i7',
    ]);
  });

  it('pages 15 at a time and words the count', () => {
    expect(pageCount(20)).toBe(2);
    expect(pageCount(0)).toBe(1);
    expect(pageOf(all, 1)).toHaveLength(15);
    expect(pageOf(all, 2)).toHaveLength(5);
    expect(countText(1, 20, false)).toBe('1 invoice');
    expect(countText(3, 20, true)).toBe('3 invoices (of 20)');
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(hasFilters({ ...NO_FILTERS, buyer: 'x' })).toBe(true);
    expect(invoiceGst(inv(1))).toBe(180);
    expect(firmOptions(all).map((f) => f.name)).toEqual(['Mavin Credits', 'Vinayak Associates']);
  });
});

describe('Accounts receivables status (parity with the web)', () => {
  const acc = (over: Record<string, unknown> = {}) =>
    ({
      invoice_id: 'a',
      invoice_number: 'INV/0001',
      invoice_date: '2026-11-01',
      year: 2026,
      month: 11,
      invoice_taxable_amount: 100000,
      invoice_total_amount: 118000,
      invoice_gst_amount: 18000,
      firm_name: 'Mavin Credits',
      trade_legal_name: 'T',
      company_name: 'Acme Ltd',
      client_name: 'Raj',
      gst_no: '27AAA',
      firm_id: 1,
      credits_received: 0,
      ...over,
    }) as never;

  it('is Pending with nothing received, Partial with some, Complete when value and GST are paid', () => {
    expect(recordStatus(acc())).toBe('Pending');
    expect(recordStatus(acc({ credits_received: 50000 }))).toBe('Partial');
    expect(recordStatus(acc({ credits_received: 98000 }))).toBe('Partial'); // net value paid, GST not
    expect(recordStatus(acc({ credits_received: 116000 }))).toBe('Complete'); // 98,000 net + 18,000 GST
  });

  it('applies the 2 % default TDS and a custom rate', () => {
    // total value 100000 at 2 % TDS: net value 98000
    expect(computeReceivables(100000, 18000, 2, 98000).valueStatus).toBe('green');
    expect(computeReceivables(100000, 18000, 10, 80000).valueStatus).toBe('yellow'); // net value is 90000
    expect(computeReceivables(100000, 18000, 2, 0).gstStatus).toBe('red');
    expect(recordStatus(acc({ invoice_tds_rate: 0, credits_received: 118000 }))).toBe('Complete');
  });

  it('derives GST from the total when the server gives none', () => {
    expect(recordStatus(acc({ invoice_gst_amount: undefined, credits_received: 116000 }))).toBe(
      'Complete',
    );
  });

  it('searches firm, company, client, GSTIN, invoice number, year and month name', () => {
    const rows = [
      acc(),
      acc({ invoice_id: 'b', company_name: 'Zed', firm_id: 2, month: 3, firm_name: 'Vinayak' }),
    ];
    expect(filterAccounts(rows, '', 'All')).toHaveLength(2);
    expect(filterAccounts(rows, 'zed', 'All')).toHaveLength(1);
    expect(filterAccounts(rows, 'march', 'All')).toHaveLength(1);
    expect(filterAccounts(rows, 'november', 'All')).toHaveLength(1);
    expect(filterAccounts(rows, '2026', 'All')).toHaveLength(2);
    expect(filterAccounts(rows, '', '2')).toHaveLength(1);
    expect(yearMonthLabel(acc())).toBe('November 2026');
    expect(yearMonthLabel(acc({ month: 0 }))).toBe('2026');
  });
});
