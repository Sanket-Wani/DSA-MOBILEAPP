import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AccountsScreen } from '@/features/accounts/AccountsScreen';
import { DashboardScreen } from '@/features/dashboard/DashboardScreen';
import { InvoicesScreen } from '@/features/invoices/InvoicesScreen';

import { makeBackend, makeFile, makeInvoice, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;
const mockPdf = jest.fn();

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));
jest.mock('@/lib/pdf', () => ({ downloadAndSharePdf: (...a: unknown[]) => mockPdf(...a) }));
jest.mock('@/lib/config', () => ({
  ...jest.requireActual('@/lib/config'),
  getConfigResult: () => ({
    ok: true,
    config: {
      env: 'staging',
      apiUrl: 'https://api.example.test',
      isProduction: false,
      showEnvLabel: true,
    },
  }),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

async function renderUi(ui: ReactElement, setup?: (be: FakeBackend) => void) {
  mockBackend = makeBackend([
    makeFile(1, { status: 'Sanction' }),
    makeFile(3, { status: 'Disburse' }),
  ]);
  setup?.(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>
    </QueryClientProvider>,
  );
}

const press = (name: string | RegExp, index = 0) =>
  fireEvent.press(screen.getAllByRole('button', { name })[index]!);
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  mockPdf.mockReset().mockResolvedValue({ ok: true });
});

describe('Create New Invoice', () => {
  const open = async () => {
    await renderUi(<InvoicesScreen />);
    await waitFor(() =>
      expect(screen.getByLabelText('Supplier')).toHaveAccessibilityValue({ text: 'Mavin Credits' }),
    );
  };
  const pickFile = async () => {
    await press('File Ref');
    await press('Select file 26-HL-0001');
    await screen.findByDisplayValue('Demo Company 1');
  };

  it('shows the official sheet with the first firm as supplier', async () => {
    await open();
    expect(screen.getByText('TAX INVOICE')).toBeOnTheScreen();
    expect(screen.getByLabelText('Invoice No.').props.value).toBe('(Auto-generated on Save)');
    expect(screen.getByText('OFFICIAL BUILT-IN FORMAT')).toBeOnTheScreen();
    expect(screen.getByText('GSTN 27AAUCM0275A1ZH')).toBeOnTheScreen();
    expect(screen.getByText('CIN U66190PN2025PTC247784')).toBeOnTheScreen();
    expect(screen.getByText('smeloans@mavincredit.com | www.mavincredit.com')).toBeOnTheScreen();
    expect(screen.getByText('BANK DETAILS — MAVIN CREDITS')).toBeOnTheScreen();
    expect(screen.getByText(/Rupees Zero Only/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save Invoice' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'No' })).toBeChecked();
  });

  it('switches the supplier details with the firm (no CIN for Vinayak)', async () => {
    await open();
    await press('Supplier');
    await fireEvent.press(screen.getByRole('radio', { name: 'Vinayak Associates' }));
    expect(screen.getByText('GSTN 27AAAAV1234A1Z5')).toBeOnTheScreen();
    expect(screen.queryByText('CIN U66190PN2025PTC247784')).toBeNull();
    expect(
      screen.getByText('contact@vinayakassociates.in | www.vinayakassociates.in'),
    ).toBeOnTheScreen();
    expect(screen.getByText('BANK DETAILS — VINAYAK ASSOCIATES')).toBeOnTheScreen();
  });

  it('lists only approved accounts, searchable, and fills the sheet from the selected file', async () => {
    await open();
    await press('File Ref');
    expect(await screen.findByText('2 approved accounts')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Select file 26-HL-0001' })).toBeOnTheScreen();
    await type('Search approved accounts', 'zzz');
    expect(screen.getByText('No approved accounts match.')).toBeOnTheScreen();
    await type('Search approved accounts', 'demo company 3');
    expect(screen.queryByRole('button', { name: 'Select file 26-HL-0001' })).toBeNull();
    await type('Search approved accounts', '');
    await press('Select file 26-HL-0001');

    await screen.findByDisplayValue('Demo Company 1');
    expect(mockBackend.callsTo('GET', '/api/invoices/lookup/26-HL-0001')).toHaveLength(1);
    expect(screen.getByLabelText('File Ref')).toHaveAccessibilityValue({ text: '26-HL-0001' });
    expect(screen.getByDisplayValue('Client 1')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('client1@example.test')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('27ABCDE1001F1Z5')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('LN-C1')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('MCF-260001')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('750000')).toBeOnTheScreen();
    expect(screen.getByText('Home Loan')).toBeOnTheScreen();
  });

  it('does not overwrite loan account / MCF that were already typed', async () => {
    await open();
    await type('Loan Account No.', 'MY-LOAN');
    await pickFile();
    expect(screen.getByDisplayValue('MY-LOAN')).toBeOnTheScreen();
  });

  it('shows a lookup error', async () => {
    await open();
    mockBackend.failNext.set('GET /api/invoices/lookup/26-HL-0001', {
      status: 400,
      body: { error: 'Invoices can only be created for Sanctioned or Disbursed files.' },
    });
    await press('File Ref');
    await press('Select file 26-HL-0001');
    expect(
      await screen.findByText(/Invoices can only be created for Sanctioned or Disbursed/),
    ).toBeOnTheScreen();
  });

  it('takes the totals from the SERVER: CGST+SGST for a same-state buyer, with words', async () => {
    await open();
    await pickFile();
    await type('Taxable Value', '10000');
    expect(await screen.findByText('CGST 9%')).toBeOnTheScreen();
    expect(screen.getByText('SGST 9%')).toBeOnTheScreen();
    expect(screen.queryByText(/IGST/)).toBeNull();
    expect(screen.getByText('11,800')).toBeOnTheScreen();
    expect(screen.getByText(/Rupees Eleven Thousand Eight Hundred Only/)).toBeOnTheScreen();
    expect(mockBackend.callsTo('POST', '/api/tax-rates/calculate').at(-1)?.body).toEqual({
      amount: 10000,
      sac: '997159',
      firm_id: 1,
      client_gstin: '27ABCDE1001F1Z5',
      reverse_charge: false,
    });
  });

  it('shows IGST for an out-of-state buyer and sends reverse_charge for RCM Yes', async () => {
    await renderUi(<InvoicesScreen />, (be) => {
      be.files = [
        makeFile(2, { status: 'Sanction', gst_no: '24AABCG1234J1Z6', company_name: 'Gujarat Co' }),
      ];
    });
    await waitFor(() =>
      expect(screen.getByLabelText('Supplier')).toHaveAccessibilityValue({ text: 'Mavin Credits' }),
    );
    await press('File Ref');
    await press('Select file 26-HL-0002');
    await screen.findByDisplayValue('Gujarat Co');
    await type('Taxable Value', '5000');
    expect(await screen.findByText('IGST 18%')).toBeOnTheScreen();
    expect(screen.queryByText(/CGST/)).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'Yes' }));
    await waitFor(() =>
      expect(mockBackend.callsTo('POST', '/api/tax-rates/calculate').at(-1)?.body).toMatchObject({
        reverse_charge: true,
      }),
    );
  });

  it('shows the server message if the calculation fails (no client-side GST fallback)', async () => {
    await open();
    await pickFile();
    mockBackend.failNext.set('POST /api/tax-rates/calculate', {
      status: 400,
      body: { error: 'Tax rate configuration missing for SAC code "997159".' },
    });
    await type('Taxable Value', '10000');
    expect(await screen.findByText(/Tax rate configuration missing/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save Invoice' })).toBeDisabled();
  });

  it('saves with the web payload, then turns read-only with the number and the PDF button', async () => {
    await open();
    await pickFile();
    await type('Taxable Value', '10000');
    await screen.findByText('CGST 9%');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Invoice' })).toBeEnabled());
    await press('Save Invoice');

    expect(await screen.findByText(/saved into database!/)).toBeOnTheScreen();
    expect(screen.getAllByText(/INV\/2026-27\/0001/).length).toBeGreaterThan(0);
    const body = mockBackend.callsTo('POST', '/api/invoices')[0]?.body as Record<string, unknown>;
    expect(body).toMatchObject({
      firm_id: 1,
      file_id: '26-HL-0001',
      loan_account_no: 'LN-C1',
      mcf_no: 'MCF-260001',
      disbursement_amount: 750000,
      sac: '997159',
      amount: 10000,
      reverse_charge: false,
    });
    expect(Object.keys(body)).not.toContain('client_name'); // buyer details are never sent
    expect(screen.queryByRole('button', { name: 'Save Invoice' })).toBeNull();
    expect(screen.getByLabelText('Loan Account No.').props.editable).toBe(false);
    expect(screen.getByLabelText('Invoice No.').props.value).toBe('INV/2026-27/0001');

    await press('Download Invoice PDF');
    expect(mockPdf).toHaveBeenCalledWith(
      expect.stringMatching(/^\/api\/invoices\/inv-1\/pdf$/),
      'INV/2026-27/0001',
    );

    await press('New Invoice');
    expect(screen.getByLabelText('Invoice No.').props.value).toBe('(Auto-generated on Save)');
    expect(screen.getByRole('button', { name: 'Save Invoice' })).toBeDisabled();
    expect(screen.getByLabelText('File Ref').props.accessibilityValue.text).toBe('');
  });

  it('shows the server text on a save error and keeps the form', async () => {
    await open();
    await pickFile();
    await type('Taxable Value', '10000');
    await screen.findByText('CGST 9%');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Invoice' })).toBeEnabled());
    mockBackend.failNext.set('POST /api/invoices', {
      status: 400,
      body: { error: 'Loan Account number is required' },
    });
    await press('Save Invoice');
    expect(await screen.findByText('Loan Account number is required')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save Invoice' })).toBeOnTheScreen();
  });

  it('refuses an invalid typed date by keeping Save disabled', async () => {
    await open();
    await pickFile();
    await type('Taxable Value', '10000');
    await screen.findByText('CGST 9%');
    await type('Date', '31/02/2026');
    expect(screen.getByRole('button', { name: 'Save Invoice' })).toBeDisabled();
    await type('Date', '27/11/2026');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Invoice' })).toBeEnabled());
  });
});

describe('View Invoices', () => {
  const open = async (count = 20) => {
    await renderUi(<InvoicesScreen />, (be) => {
      be.invoices = Array.from({ length: count }, (_, i) => makeInvoice(i + 1));
    });
  };
  const goView = async () => {
    await fireEvent.press(screen.getByRole('tab', { name: 'View Invoices' }));
    await screen.findByText(/invoices?( \(of \d+\))?$/);
  };

  it('lists invoices newest first, 15 per page, with the web columns and count', async () => {
    await open(20);
    await goView();
    expect(screen.getByText('20 invoices')).toBeOnTheScreen();
    for (const h of ['Invoice No.', 'Date', 'Firm', 'Buyer', 'Taxable Value', 'GST', 'Total']) {
      expect(screen.getAllByText(h).length).toBeGreaterThan(0);
    }
    // newest first: n=20 has the latest date (10 + 20 days is clamped by the fake: 2026-11-30)
    expect(screen.getByLabelText('Open invoice INV/2026-27/0020')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Open invoice INV/2026-27/0001')).toBeNull(); // on page 2
    expect(screen.getByText(/records/)).toHaveTextContent('Showing 1 to 15 of 20 records');
    await press('Next page');
    expect(await screen.findByLabelText('Open invoice INV/2026-27/0001')).toBeOnTheScreen();
  });

  it('filters by buyer, firm and date, shows "(of N)", and clears', async () => {
    await open(6);
    await goView();
    await type('Buyer', 'company 3');
    expect(await screen.findByText('1 invoice (of 6)')).toBeOnTheScreen();
    expect(screen.getByLabelText('Open invoice INV/2026-27/0003')).toBeOnTheScreen();

    await press('Clear filters');
    expect(await screen.findByText('6 invoices')).toBeOnTheScreen();

    await press('Firm');
    await fireEvent.press(screen.getByRole('radio', { name: 'Vinayak Associates' }));
    expect(await screen.findByText('3 invoices (of 6)')).toBeOnTheScreen();

    await press('Clear filters');
    await type('Date from', '14/11/2026');
    await type('Date to', '15/11/2026');
    expect(await screen.findByText('2 invoices (of 6)')).toBeOnTheScreen();
  });

  it('shows the web empty texts', async () => {
    await open(0);
    await goView().catch(() => undefined);
    expect(await screen.findByText('No invoices have been generated yet.')).toBeOnTheScreen();
  });

  it('opens an invoice as a PDF and shows a message if that fails', async () => {
    await open(3);
    await goView();
    await press('Open invoice INV/2026-27/0003');
    expect(mockPdf).toHaveBeenCalledWith('/api/invoices/inv-3/pdf', 'INV/2026-27/0003');

    mockPdf.mockResolvedValueOnce({
      ok: false,
      message: 'Could not open the PDF. Please try again.',
    });
    await press('Open invoice INV/2026-27/0002');
    expect(await screen.findByText('Could not open the PDF. Please try again.')).toBeOnTheScreen();
    await press('Dismiss');
    expect(screen.queryByText('Could not open the PDF. Please try again.')).toBeNull();
  });

  it('shows a generic error with retry on a server failure', async () => {
    await renderUi(<InvoicesScreen />);
    mockBackend.failNext.set('GET /api/invoices', { status: 500, body: { error: 'SQLITE boom' } });
    await fireEvent.press(screen.getByRole('tab', { name: 'View Invoices' }));
    expect(await screen.findByText(/Something went wrong on the server/)).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).toBeNull();
  });
});

describe('Accounts', () => {
  const rec = (n: number, over: Record<string, unknown> = {}) => ({
    invoice_id: `a${n}`,
    invoice_number: `INV/2026-27/000${n}`,
    invoice_date: '2026-11-13',
    year: 2026,
    month: 11,
    invoice_taxable_amount: 100000,
    invoice_total_amount: 118000,
    invoice_gst_amount: 18000,
    firm_id: 1,
    firm_name: 'Mavin Credits',
    trade_legal_name: `Trade ${n}`,
    company_name: `Account Co ${n}`,
    client_name: `Client ${n}`,
    gst_no: n === 2 ? 'URP' : '27AABCK4321E1Z0',
    credits_received: 0,
    ...over,
  });
  const open = async (
    rows = [
      rec(1),
      rec(2, { credits_received: 50000, firm_id: 2, firm_name: 'Vinayak Associates' }),
      rec(3, { credits_received: 116000 }),
    ],
  ) =>
    renderUi(<AccountsScreen />, (be) => {
      be.accounts = rows;
    });

  it('lists the ledger with the web columns and Pending / Partial / Complete badges', async () => {
    await open();
    expect(await screen.findByText('Account Co 1')).toBeOnTheScreen();
    for (const h of [
      'Firm',
      'Year & Month',
      'Client / Company & GSTN',
      'Invoice Amount',
      'Invoice Date',
    ]) {
      expect(screen.getByText(h)).toBeOnTheScreen();
    }
    expect(screen.getAllByText('November 2026')).toHaveLength(3);
    expect(screen.getAllByText('13 Nov 2026')).toHaveLength(3);
    expect(screen.getAllByText('1,18,000')).toHaveLength(3);
    expect(screen.getByText('Client: Client 1')).toBeOnTheScreen();
    expect(screen.getAllByText('GSTN: 27AABCK4321E1Z0')).toHaveLength(2);
    expect(screen.getByText('GSTN: Unregistered')).toBeOnTheScreen(); // URP
    expect(screen.getByText('Pending')).toBeOnTheScreen();
    expect(screen.getByText('Partial')).toBeOnTheScreen();
    expect(screen.getByText('Complete')).toBeOnTheScreen();
  });

  it('searches and filters by firm; shows the web empty texts', async () => {
    await open();
    await screen.findByText('Account Co 1');
    await type('Search accounts', 'co 3');
    expect(screen.queryByText('Account Co 1')).toBeNull();
    expect(screen.getByText('Account Co 3')).toBeOnTheScreen();
    await type('Search accounts', 'nothing-here');
    expect(screen.getByText('No ledger entries match your search query')).toBeOnTheScreen();
    expect(screen.getByText('Try clearing or modifying your search filter.')).toBeOnTheScreen();
    await press('Clear');

    await press('Firm');
    await fireEvent.press(screen.getByRole('radio', { name: 'Vinayak Associates' }));
    expect(screen.getByText('Account Co 2')).toBeOnTheScreen();
    expect(screen.queryByText('Account Co 1')).toBeNull();
  });

  it('shows the empty ledger text', async () => {
    await open([]);
    expect(await screen.findByText('No invoice ledger entries found')).toBeOnTheScreen();
    expect(
      screen.getByText('Generate an invoice in Invoices to initialize an accounts ledger row.'),
    ).toBeOnTheScreen();
  });

  it('shows a generic error on a server failure', async () => {
    await renderUi(<AccountsScreen />, (be) =>
      be.failNext.set('GET /api/accounts', { status: 500, body: { error: 'SQLITE boom' } }),
    );
    expect(await screen.findByText(/Something went wrong on the server/)).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).toBeNull();
  });
});

describe('Dashboard (Home)', () => {
  it('opens on File Logged-in and switches to Accounts and back', async () => {
    await renderUi(<DashboardScreen />, (be) => {
      be.accounts = [
        {
          invoice_id: 'a1',
          invoice_number: 'INV/1',
          invoice_date: '2026-11-13',
          year: 2026,
          month: 11,
          invoice_taxable_amount: 1,
          invoice_total_amount: 1,
          firm_id: 1,
          firm_name: 'Mavin Credits',
          company_name: 'Account Co 1',
          client_name: '',
          trade_legal_name: '',
          gst_no: '',
          credits_received: 0,
        },
      ];
    });
    expect(
      screen.getByRole('tab', { name: 'File Logged-in' }).props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(await screen.findByRole('button', { name: 'New File Entry' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'Accounts' }));
    expect(await screen.findByText('Account Co 1')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'New File Entry' })).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'File Logged-in' }));
    expect(await screen.findByRole('button', { name: 'New File Entry' })).toBeOnTheScreen();
  });
});
