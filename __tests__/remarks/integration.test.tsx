import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AccountsScreen } from '@/features/accounts/AccountsScreen';
import { ViewInvoices } from '@/features/invoices/ViewInvoices';

import { makeBackend, makeInvoice, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;
const mockPdf = jest.fn();

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));
jest.mock('@/lib/pdf', () => ({
  ...jest.requireActual('@/lib/pdf'),
  downloadAndSharePdf: (...a: unknown[]) => mockPdf(...a),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const REMARKS = {
  id: 'inv-1',
  invoice_number: 'INV/2026-27/0001',
  invoice_date: '2026-11-11',
  client_company_snapshot: 'Buyer Company 1',
  amount: 100000,
  cgst_amount: 0,
  sgst_amount: 0,
  igst_amount: 18000,
  total_amount: 118000,
  tds_rate: 2,
};

async function renderUi(ui: ReactElement, setup: (be: FakeBackend) => void) {
  mockBackend = makeBackend();
  mockBackend.remarks.invoices['inv-1'] = REMARKS;
  setup(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockPdf.mockReset();
  mockPdf.mockResolvedValue({ ok: true });
});

describe('View Invoices viewer', () => {
  const open = async () => {
    await renderUi(<ViewInvoices />, (be) => (be.invoices = [makeInvoice(1)]));
    await fireEvent.press(await screen.findByLabelText('Remarks for INV/2026-27/0001'));
  };

  it('opens the Remarks page of the tapped invoice with its list header', async () => {
    await open();
    expect(await screen.findByText('Billing Info')).toBeTruthy();
    expect(screen.getByLabelText('IGST Pending 18,000')).toBeTruthy();
    expect(screen.getByText('All invoices')).toBeTruthy();
    expect(screen.getByText('Invoice No')).toBeTruthy();
    expect(screen.getByText('Mavin Credits')).toBeTruthy();
    expect(screen.getByRole('tab', { name: '2 Remarks' }).props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it('switches to the Invoice page and opens the PDF', async () => {
    await open();
    await fireEvent.press(await screen.findByRole('tab', { name: '1 Invoice' }));
    await fireEvent.press(screen.getByLabelText('Open invoice PDF'));
    expect(mockPdf).toHaveBeenCalledWith('/api/invoices/inv-1/pdf', 'INV/2026-27/0001');
  });

  it('shows the share failure on the Invoice page', async () => {
    mockPdf.mockResolvedValue({ ok: false, message: 'Could not open the PDF. Please try again.' });
    await open();
    await fireEvent.press(await screen.findByRole('tab', { name: '1 Invoice' }));
    await fireEvent.press(screen.getByLabelText('Open invoice PDF'));
    expect(await screen.findByText('Could not open the PDF. Please try again.')).toBeTruthy();
  });

  it('goes back to the list', async () => {
    await open();
    await fireEvent.press(await screen.findByLabelText('All invoices'));
    expect(await screen.findByLabelText('Open invoice INV/2026-27/0001')).toBeTruthy();
  });

  it('still opens the PDF from the row, as before', async () => {
    await renderUi(<ViewInvoices />, (be) => (be.invoices = [makeInvoice(1)]));
    await fireEvent.press(await screen.findByLabelText('Open invoice INV/2026-27/0001'));
    expect(mockPdf).toHaveBeenCalledWith('/api/invoices/inv-1/pdf', 'INV/2026-27/0001');
  });
});

describe('Accounts row remarks', () => {
  const row = {
    invoice_id: 'inv-1',
    invoice_number: 'INV/2026-27/0001',
    invoice_date: '2026-11-11',
    year: 2026,
    month: 11,
    invoice_taxable_amount: 100000,
    invoice_total_amount: 118000,
    invoice_gst_amount: 18000,
    firm_id: 1,
    firm_name: 'Mavin Credits',
    trade_legal_name: 'Trade One',
    company_name: 'Account Co 1',
    client_name: 'Client 1',
    gst_no: '27AABCK4321E1Z0',
    credits_received: 0,
  };
  const open = async () => {
    await renderUi(<AccountsScreen />, (be) => (be.accounts = [{ ...row }]));
    await fireEvent.press(await screen.findByLabelText('Open ledger details INV/2026-27/0001'));
  };

  it('opens the billing, credits and sub-commission of the row without the invoice header', async () => {
    await open();
    expect(await screen.findByText('Billing Info')).toBeTruthy();
    expect(screen.getByText('Sub Commission')).toBeTruthy();
    expect(screen.queryByText('Billed To')).toBeNull();
  });

  it('saves ledger details by refreshing the row status', async () => {
    await open();
    await screen.findByText('Billing Info');
    const before = mockBackend.callsTo('GET', '/api/accounts').length;
    await fireEvent.press(screen.getByLabelText('Save Ledger Details'));
    expect(await screen.findByText('Ledger details saved.')).toBeTruthy();
    expect(mockBackend.callsTo('GET', '/api/accounts').length).toBeGreaterThan(before);
    expect(screen.getByText('Billing Info')).toBeTruthy();
  });

  it('refreshes and closes', async () => {
    await open();
    await screen.findByText('Billing Info');
    await fireEvent.press(screen.getByLabelText('Close'));
    await waitFor(() => expect(screen.queryByText('Billing Info')).toBeNull());
    expect(await screen.findByText('Ledger details saved.')).toBeTruthy();
  });

  it('shows a message when the refresh fails', async () => {
    await open();
    await screen.findByText('Billing Info');
    mockBackend.failNext.set('GET /api/accounts', { status: 500, body: { error: 'x' } });
    await fireEvent.press(screen.getByLabelText('Save Ledger Details'));
    expect(await screen.findByText('Failed to refresh accounts ledger')).toBeTruthy();
  });
});
