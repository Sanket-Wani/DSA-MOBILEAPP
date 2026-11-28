import { File } from 'expo-file-system';

import type { RemarksInvoice } from '@/api/remarks';
import {
  COMMISSION_GST_RATE,
  TDS_SECTION_RATES,
  computeCommission,
} from '@/features/remarks/commission';
import {
  billingOf,
  creditBody,
  emptyRow,
  inr,
  receivedOf,
  refTitle,
  rowOfCredit,
} from '@/features/remarks/logic';
import { sharedTypeOf } from '@/lib/pdf';
import { MAX_COMMISSION_FILE_BYTES, pickCommissionFile } from '@/lib/upload';

jest.mock('expo-file-system', () => ({ File: { pickFileAsync: jest.fn() } }));

describe('computeCommission (copied from the web)', () => {
  it('has the web rates', () => {
    expect(TDS_SECTION_RATES).toEqual({ '194C': 2, '194J': 10 });
    expect(COMMISSION_GST_RATE).toBe(18);
  });
  it('applies the percentage to the total value when TDS is included', () => {
    expect(computeCommission(100000, 2, 2, true, '194C', false)).toEqual({
      base: 100000,
      commission: 2000,
      tds: 40,
      gst: 0,
      total: 1960,
    });
  });
  it('applies it to the value after the invoice TDS when excluded, and adds GST for a GST holder', () => {
    expect(computeCommission(100000, 2, 2, false, '194J', true)).toEqual({
      base: 98000,
      commission: 1960,
      tds: 196,
      gst: 352.8,
      total: 2116.8,
    });
  });
});

describe('remarks logic', () => {
  const invoice: RemarksInvoice = {
    id: 'i',
    invoice_number: 'N',
    invoice_date: '2026-04-10',
    client_company_snapshot: 'Acme',
    amount: 100000,
    cgst_amount: 9000,
    sgst_amount: 9000,
    igst_amount: 0,
    total_amount: 118000,
    tds_rate: 2,
  };
  it('formats whole rupees with Indian grouping', () => {
    expect(inr(1234567.6)).toBe('12,34,568');
  });
  it('builds a credit body only for a positive amount', () => {
    const row = {
      ...emptyRow('n0', '2026-04-10'),
      amount: '250.5',
      bank_account_id: '3',
      ref_code: ' rc1 ',
    };
    expect(creditBody(row)).toEqual({
      amount: 250.5,
      credit_date: '2026-04-10',
      bank_account_id: 3,
      ref_code: 'rc1',
    });
    expect(creditBody({ ...row, amount: '' })).toBeNull();
    expect(creditBody({ ...row, amount: '0' })).toBeNull();
    expect(creditBody({ ...row, bank_account_id: '' })?.bank_account_id).toBeNull();
  });
  it('turns a saved credit into a row', () => {
    expect(
      rowOfCredit({
        id: 5,
        amount: 100,
        credit_date: '2026-04-01',
        bank_account_id: 2,
        ref_code: 'X',
        match: null,
        warning: null,
      }),
    ).toMatchObject({ key: 'c5', id: 5, amount: '100', bank_account_id: '2', ref_code: 'X' });
  });
  it('sums only positive amounts', () => {
    const r = (amount: string) => ({ ...emptyRow('k', 'd'), amount });
    expect(receivedOf([r('100'), r('-5'), r('abc'), r('50.5')])).toBe(150.5);
  });
  it('describes the ref code link', () => {
    const row = emptyRow('k', 'd');
    expect(refTitle(row)).toMatch(/Enter the Ref Code shown in Banking/);
    const matched = {
      ...row,
      match: {
        bank_name: 'HDFC',
        account_last4: '5678',
        transaction_date: '2026-04-17',
        credit: 50000,
      },
    };
    expect(refTitle(matched)).toBe('HDFC ••5678 · 17 Apr 2026 · 50,000 credited');
    expect(refTitle({ ...matched, warning: 'Mismatch' })).toBe(
      'HDFC ••5678 · 17 Apr 2026 · 50,000 credited\nMismatch',
    );
  });
  it('allocates receipts to the net value first, then GST pro-rata', () => {
    const none = billingOf(invoice, 0);
    expect(none.rc.valueStatus).toBe('red');
    expect(none.isIgst).toBe(false);
    const net = billingOf(invoice, 98000);
    expect(net.rc.valueStatus).toBe('green');
    expect(net.chips.sgst.status).toBe('red');
    const part = billingOf(invoice, 107000);
    expect(part.chips.sgst).toEqual({ got: 4500, status: 'yellow' });
    const all = billingOf(invoice, 116000);
    expect(all.chips.cgst.status).toBe('green');
    expect(billingOf(invoice, 120000).rc.excess).toBe(4000);
  });
});

describe('files', () => {
  it('chooses the share type from the file name', () => {
    expect(sharedTypeOf('a.PNG')).toBe('png');
    expect(sharedTypeOf('a.jpeg')).toBe('jpg');
    expect(sharedTypeOf('a.jpg')).toBe('jpg');
    expect(sharedTypeOf('a.pdf')).toBe('pdf');
    expect(sharedTypeOf(null)).toBe('pdf');
  });

  const pick = File.pickFileAsync as unknown as jest.Mock;
  const picked = (over: Record<string, unknown>) => ({
    canceled: false,
    result: { uri: 'file:///c/x', name: 'scan.png', type: 'image/png', size: 100, ...over },
  });
  it('accepts a PNG or JPG and keeps the right type', async () => {
    pick.mockResolvedValue(picked({}));
    expect(await pickCommissionFile()).toEqual({
      ok: true,
      part: { uri: 'file:///c/x', name: 'scan.png', type: 'image/png' },
      size: 100,
    });
    pick.mockResolvedValue(picked({ name: 'photo', type: 'image/jpeg' }));
    expect(await pickCommissionFile()).toMatchObject({
      ok: true,
      part: { name: 'photo.jpg', type: 'image/jpeg' },
    });
  });
  it('rejects other types and files over 10 MB', async () => {
    pick.mockResolvedValue(picked({ name: 'sheet.xlsx', type: 'application/vnd.ms-excel' }));
    expect(await pickCommissionFile()).toEqual({
      ok: false,
      message: 'Only PDF, PNG or JPG files are allowed.',
    });
    pick.mockResolvedValue(picked({ size: MAX_COMMISSION_FILE_BYTES + 1 }));
    expect(await pickCommissionFile()).toEqual({
      ok: false,
      message: 'File exceeds the 10 MB limit.',
    });
  });
});
