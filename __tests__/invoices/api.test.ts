import { listAccounts } from '@/api/accounts';
import { listInvoiceableFiles } from '@/api/files';
import { createInvoice, invoicePdfPath, listInvoices, lookupInvoiceFile } from '@/api/invoices';
import { fetchMasterData } from '@/api/masterData';
import { calculateTax, listTaxRates } from '@/api/taxRates';

import { makeBackend, makeFile, makeInvoice } from '../helpers/fakeBackend';

describe('tax API', () => {
  it('lists rates and asks the SERVER to calculate GST (no client maths)', async () => {
    const be = makeBackend();
    expect((await listTaxRates(be.client))[0]).toMatchObject({ sac_code: '997159', gst_rate: 18 });

    const same = await calculateTax(
      {
        amount: 10000,
        sac: '997159',
        firmId: 1,
        clientGstin: '27ABCDE1234F1Z5',
        reverseCharge: false,
      },
      be.client,
    );
    expect(be.callsTo('POST', '/api/tax-rates/calculate')[0]?.body).toEqual({
      amount: 10000,
      sac: '997159',
      firm_id: 1,
      client_gstin: '27ABCDE1234F1Z5',
      reverse_charge: false,
    });
    expect(same).toMatchObject({
      isInterState: false,
      cgstAmount: 900,
      sgstAmount: 900,
      totalAmount: 11800,
    });

    const inter = await calculateTax(
      {
        amount: 10000,
        sac: '997159',
        firmId: 1,
        clientGstin: '24AABCG1234J1Z6',
        reverseCharge: false,
      },
      be.client,
    );
    expect(inter).toMatchObject({ isInterState: true, igstAmount: 1800 });

    const rcm = await calculateTax(
      { amount: 10000, sac: '997159', firmId: 1, clientGstin: '24X', reverseCharge: true },
      be.client,
    );
    expect(rcm.totalTax).toBe(0);
  });

  it('keeps the server message on a 400', async () => {
    const be = makeBackend();
    await expect(
      calculateTax(
        { amount: 1, sac: '1', firmId: 99, clientGstin: '', reverseCharge: false },
        be.client,
      ),
    ).rejects.toMatchObject({ kind: 'validation', message: 'Configured firm not found.' });
  });
});

describe('invoices API', () => {
  it('lists, looks up a file, and creates with the web payload', async () => {
    const be = makeBackend([makeFile(1, { status: 'Sanction' }), makeFile(2)]);
    be.invoices = [makeInvoice(1)];
    expect((await listInvoices(be.client))[0]).toMatchObject({
      invoice_number: 'INV/2026-27/0001',
      client_company_snapshot: 'Buyer Company 1',
    });

    const found = await lookupInvoiceFile('26-HL-0001', be.client);
    expect(found.file).toMatchObject({
      company_name: 'Demo Company 1',
      gst_no: expect.any(String),
    });
    expect(found.suggestedDisbursementAmount).toBe(750000);

    const created = await createInvoice(
      {
        firm_id: 1,
        file_id: '26-HL-0001',
        loan_account_no: 'LN-1',
        mcf_no: 'MCF-1',
        disbursement_amount: 750000,
        sac: '997159',
        amount: 10000,
        invoice_date: '2026-11-27',
        reverse_charge: false,
      },
      be.client,
    );
    expect(created.invoice_number).toBe('INV/2026-27/0002');
    expect(be.callsTo('POST', '/api/invoices')[0]?.body).toMatchObject({
      file_id: '26-HL-0001',
      amount: 10000,
    });
  });

  it('keeps the 400 text when the file cannot be invoiced; unknown file is 404', async () => {
    const be = makeBackend([makeFile(2)]); // status WIP
    await expect(lookupInvoiceFile('26-HL-0002', be.client)).rejects.toMatchObject({
      kind: 'validation',
      message: expect.stringContaining(
        'Invoices can only be created for Sanctioned or Disbursed files',
      ),
    });
    await expect(lookupInvoiceFile('NOPE', be.client)).rejects.toMatchObject({ kind: 'notFound' });
  });

  it('asks only for invoiceable files and builds the PDF path', async () => {
    const be = makeBackend([
      makeFile(1, { status: 'Sanction' }),
      makeFile(2),
      makeFile(3, { status: 'Disburse' }),
    ]);
    const files = await listInvoiceableFiles(be.client);
    expect(files.map((f) => f.id)).toEqual(['26-HL-0001', '26-HL-0003']);
    expect(be.callsTo('GET', '/api/files')[0]?.params).toEqual({
      status: 'Disburse,Sanction,Approved',
      limit: 100,
    });
    expect(invoicePdfPath('a b')).toBe('/api/invoices/a%20b/pdf');
  });

  it('never shows raw text for a server error', async () => {
    const be = makeBackend();
    be.failNext.set('GET /api/invoices', { status: 500, body: { error: 'SQLITE boom' } });
    await expect(listInvoices(be.client)).rejects.toMatchObject({ kind: 'server' });
  });
});

describe('accounts and firms API', () => {
  it('lists ledger rows with defaults for missing values', async () => {
    const be = makeBackend();
    be.accounts = [
      {
        invoice_id: 'a',
        invoice_number: 'INV/1',
        invoice_date: '2026-11-01',
        year: 2026,
        month: 11,
        invoice_taxable_amount: 100,
        invoice_total_amount: 118,
        firm_name: 'Mavin',
        gst_no: null,
        credits_received: null,
      },
    ];
    expect((await listAccounts(be.client))[0]).toMatchObject({
      gst_no: '',
      credits_received: 0,
      invoice_total_amount: 118,
    });
  });

  it('reads the firm details the invoice sheet needs', async () => {
    const be = makeBackend();
    const { firms } = await fetchMasterData(be.client);
    expect(firms[0]).toMatchObject({
      gstin: '27AAUCM0275A1ZH',
      bank_name: 'HDFC Bank',
      ifsc_code: 'HDFC0000240',
    });
  });
});
