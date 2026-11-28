import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { TransactionsScreen } from '@/features/banking/TransactionsScreen';

import { makeBackend, makeInvoice, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;
let mockParams: { accountId?: string; ym?: string } = {};

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));
jest.mock('expo-router', () => ({ useLocalSearchParams: () => mockParams }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const txn = (id: number, over: Record<string, unknown>) => ({
  id,
  account_id: 1,
  transaction_date: '2026-04-02',
  particulars: 'UPI/ACME LTD',
  debit: 0,
  credit: 0,
  balance: 0,
  remarks: '',
  ledger_head_id: null,
  ledger_head_name: null,
  ledger_head_path: null,
  invoice_number: null,
  ref_code: null,
  ...over,
});

async function renderScreen(
  setup?: (be: FakeBackend) => void,
  params = { accountId: '1', ym: '2026-04' },
  ready = 'UPI/ACME LTD',
) {
  mockParams = params;
  mockBackend = makeBackend();
  mockBackend.banking.accounts = [
    {
      id: 1,
      bank_name: 'HDFC Bank',
      branch: 'Shivajinagar',
      account_type: 'CA',
      ifsc_code: 'HDFC0000240',
      account_number: '50200012345678',
      account_holder_name: 'Vinayak Associates',
      monthly_statuses: {},
    },
  ];
  mockBackend.banking.transactions = [
    txn(11, { credit: 50000, balance: 150000, ref_code: 'RC-001' }),
    txn(12, {
      transaction_date: '2026-04-10',
      particulars: 'NEFT RENT',
      debit: 20000,
      balance: 130000,
      remarks: 'Paid rent',
      ledger_head_id: 3,
      ledger_head_name: 'Rent',
      ledger_head_path: 'Admin / Office / Rent',
      invoice_number: 'INV-002',
    }),
    txn(13, { transaction_date: '2026-03-05', particulars: 'OLD MARCH', credit: 10, balance: 10 }),
  ];
  mockBackend.banking.ledger = [
    { id: 1, parent_id: null, node_type: 'folder', name: 'Admin' },
    { id: 2, parent_id: 1, node_type: 'folder', name: 'Office' },
    { id: 3, parent_id: 2, node_type: 'head', name: 'Rent' },
    { id: 4, parent_id: 1, node_type: 'head', name: 'Tea' },
  ];
  mockBackend.invoices = [
    makeInvoice(1, { invoice_number: 'INV-001', total_amount: 50000 }),
    makeInvoice(2, { invoice_number: 'INV-002', total_amount: 20000 }),
  ];
  mockBackend.banking.suggestions = [
    {
      invoice_number: 'INV-001',
      invoice_date: '2026-04-01',
      client_company_snapshot: 'Acme Ltd',
      loan_account_no: 'L1',
      total_amount: 50000,
    },
  ];
  setup?.(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <TransactionsScreen />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await screen.findByText(ready);
}

describe('Transactions', () => {
  it('shows the account, the month totals and the rows like the web', async () => {
    await renderScreen();
    expect(screen.getByText('HDFC Bank')).toBeTruthy();
    expect(screen.getByText('Current')).toBeTruthy();
    expect(screen.getByText('Transactions (2026 Apr)')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getAllByText('20,000.00')).toHaveLength(2);
    expect(screen.getByText('Total Credits (Inflow)')).toBeTruthy();
    expect(screen.getByText('Latest Running Balance')).toBeTruthy();
    expect(screen.getByText('RC-001')).toBeTruthy();
    expect(screen.getByText('NEFT RENT')).toBeTruthy();
    expect(screen.queryByText('OLD MARCH')).toBeNull();
    expect(mockBackend.callsTo('GET', '/api/banking/accounts/1/transactions')[0]?.params).toEqual({
      month: '2026-04',
    });
  });

  it('switches month and shows the web empty message for a month without rows', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Select Statement Month'));
    await fireEvent.press(await screen.findByRole('radio', { name: '2026 Mar' }));
    expect(await screen.findByText('OLD MARCH')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Select Statement Month'));
    expect(screen.getByRole('radio', { name: '2026 Apr' })).toBeTruthy();
  });

  it('says so when the selected month has no transactions', async () => {
    await renderScreen(
      undefined,
      { accountId: '1', ym: '2026-09' },
      'No Transactions Found for 2026 Sep',
    );
    expect(await screen.findByText('No Transactions Found for 2026 Sep')).toBeTruthy();
  });

  it('saves a new remark while typing, after the debounce', async () => {
    await renderScreen();
    await fireEvent.changeText(screen.getByLabelText('Remark'), 'Client payment');
    await waitFor(
      () =>
        expect(mockBackend.callsTo('PUT', '/api/banking/transactions/11/remarks')[0]?.body).toEqual(
          {
            remarks: 'Client payment',
          },
        ),
      { timeout: 3000 },
    );
    expect(mockBackend.callsTo('PUT', '/api/banking/transactions/11/remarks')).toHaveLength(1);
  });

  it('saves immediately on submit and shows the saved mark', async () => {
    await renderScreen();
    const input = screen.getByLabelText('Remark');
    await fireEvent.changeText(input, 'Quick');
    await fireEvent(input, 'submitEditing');
    await waitFor(() =>
      expect(
        mockBackend.callsTo('PUT', '/api/banking/transactions/11/remarks').length,
      ).toBeGreaterThan(0),
    );
    expect(await screen.findByLabelText('Saved')).toBeTruthy();
  });

  it('edits an existing remark through the pencil', async () => {
    await renderScreen();
    expect(screen.getByText('Paid rent')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Edit remark'));
    const input = screen.getAllByLabelText('Remark').find((n) => n.props.value === 'Paid rent')!;
    await fireEvent.changeText(input, 'Paid rent April');
    await fireEvent(input, 'submitEditing');
    await waitFor(() =>
      expect(
        mockBackend.callsTo('PUT', '/api/banking/transactions/12/remarks').at(-1)?.body,
      ).toEqual({ remarks: 'Paid rent April' }),
    );
  });

  it('shows the failure mark when a remark cannot be saved', async () => {
    await renderScreen((be) =>
      be.failNext.set('PUT /api/banking/transactions/11/remarks', { status: 500, body: {} }),
    );
    const input = screen.getByLabelText('Remark');
    await fireEvent.changeText(input, 'x');
    await fireEvent(input, 'submitEditing');
    await waitFor(() =>
      expect(
        mockBackend.callsTo('PUT', '/api/banking/transactions/11/remarks').length,
      ).toBeGreaterThan(0),
    );
    expect(await screen.findByLabelText('Failed to save')).toBeTruthy();
  });
});

describe('Ledger head', () => {
  it('assigns a head from the tree', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Add ledger head'));
    expect(await screen.findByText('Ledger Heads')).toBeTruthy();
    await fireEvent.press(await screen.findByLabelText('Folder Admin'));
    await fireEvent.press(await screen.findByLabelText('Folder Office'));
    await fireEvent.press(await screen.findByLabelText('Assign Admin / Office / Rent'));
    await waitFor(() =>
      expect(
        mockBackend.callsTo('PUT', '/api/banking/transactions/11/ledger-head')[0]?.body,
      ).toEqual({
        ledger_head_id: 3,
      }),
    );
    await waitFor(() => expect(screen.getAllByText('Rent').length).toBe(2));
  });

  it('searches the tree', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Add ledger head'));
    await fireEvent.changeText(await screen.findByLabelText('Search ledger heads'), 'tea');
    expect(await screen.findByLabelText('Assign Admin / Tea')).toBeTruthy();
    expect(screen.queryByLabelText('Folder Office')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search ledger heads'), 'zzz');
    expect(await screen.findByText('No matches for “zzz”.')).toBeTruthy();
  });

  it('removes the assigned head', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Change ledger head'));
    expect(await screen.findByText('Admin / Office / Rent')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Remove ledger head'));
    await waitFor(() =>
      expect(
        mockBackend.callsTo('PUT', '/api/banking/transactions/12/ledger-head')[0]?.body,
      ).toEqual({
        ledger_head_id: null,
      }),
    );
  });

  it('creates a master folder, a sub-folder and a head', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Add ledger head'));
    await fireEvent.press(await screen.findByLabelText('New master folder'));
    await fireEvent.changeText(screen.getByLabelText('Folder name'), 'Sales');
    await fireEvent(screen.getByLabelText('Folder name'), 'submitEditing');
    await waitFor(() =>
      expect(mockBackend.callsTo('POST', '/api/ledger')[0]?.body).toEqual({
        parent_id: null,
        node_type: 'folder',
        name: 'Sales',
      }),
    );
    expect(await screen.findByLabelText('Folder Sales')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Folder Sales'));
    await fireEvent.press(await screen.findByLabelText('Add'));
    await fireEvent.press(await screen.findByLabelText('New ledger head'));
    await fireEvent.changeText(screen.getByLabelText('Ledger head name'), 'Commission');
    await fireEvent(screen.getByLabelText('Ledger head name'), 'submitEditing');
    await waitFor(() =>
      expect(mockBackend.callsTo('POST', '/api/ledger')[1]?.body).toMatchObject({
        node_type: 'head',
        name: 'Commission',
      }),
    );
  });

  it('shows the server message for a duplicate name', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Add ledger head'));
    await fireEvent.press(await screen.findByLabelText('New master folder'));
    await fireEvent.changeText(screen.getByLabelText('Folder name'), 'Admin');
    await fireEvent(screen.getByLabelText('Folder name'), 'submitEditing');
    expect(await screen.findByText('"Admin" already exists in this folder.')).toBeTruthy();
  });

  it('renames a folder', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Add ledger head'));
    await fireEvent.press(await screen.findByLabelText('Rename Admin'));
    await fireEvent.changeText(screen.getByLabelText('Folder name'), 'Admin Costs');
    await fireEvent(screen.getByLabelText('Folder name'), 'submitEditing');
    await waitFor(() =>
      expect(mockBackend.callsTo('PUT', '/api/ledger/1')[0]?.body).toEqual({ name: 'Admin Costs' }),
    );
    expect(await screen.findByLabelText('Folder Admin Costs')).toBeTruthy();
  });

  it('confirms before deleting and words it like the web', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Add ledger head'));
    await fireEvent.press(await screen.findByLabelText('Delete Admin'));
    expect(
      await screen.findByText(
        'Delete Admin and 2 ledger heads inside it? 1 transaction will lose this ledger head.',
      ),
    ).toBeTruthy();
    expect(mockBackend.callsTo('DELETE', '/api/ledger/1')).toHaveLength(0);
    await fireEvent.press(screen.getByLabelText('Confirm delete Admin'));
    await waitFor(() => expect(mockBackend.callsTo('DELETE', '/api/ledger/1')).toHaveLength(1));
    await waitFor(() => expect(screen.queryByLabelText('Folder Admin')).toBeNull());
  });

  it('can cancel a delete', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Add ledger head'));
    await fireEvent.press(await screen.findByLabelText('Delete Admin'));
    await fireEvent.press(screen.getByLabelText('Cancel delete'));
    expect(await screen.findByLabelText('Folder Admin')).toBeTruthy();
    expect(mockBackend.callsTo('DELETE', '/api/ledger/1')).toHaveLength(0);
  });

  it('shows the server message when a head cannot be saved', async () => {
    await renderScreen((be) =>
      be.failNext.set('PUT /api/banking/transactions/11/ledger-head', {
        status: 400,
        body: { error: 'Select a valid ledger head (not a folder).' },
      }),
    );
    await fireEvent.press(screen.getByLabelText('Add ledger head'));
    await fireEvent.press(await screen.findByLabelText('Folder Admin'));
    await fireEvent.press(await screen.findByLabelText('Assign Admin / Tea'));
    expect(await screen.findByText('Select a valid ledger head (not a folder).')).toBeTruthy();
  });
});

describe('Invoice number', () => {
  it('suggests invoices for a credit and links the chosen one', async () => {
    await renderScreen();
    await fireEvent.press(screen.getAllByLabelText('Choose invoice')[0]!);
    expect(await screen.findByText('Suggested invoices')).toBeTruthy();
    expect(
      mockBackend.callsTo('GET', '/api/banking/transactions/11/invoice-suggestions'),
    ).toHaveLength(1);
    expect(await screen.findByText('Acme Ltd · 2026 Apr 1')).toBeTruthy();
    expect(screen.queryByLabelText('Link invoice INV-002')).toBeNull();
    await fireEvent.press(await screen.findByLabelText('Link invoice INV-001'));
    await waitFor(() =>
      expect(mockBackend.callsTo('PUT', '/api/banking/transactions/11/invoice')[0]?.body).toEqual({
        invoice_number: 'INV-001',
      }),
    );
    await waitFor(() => expect(screen.getAllByText('INV-001').length).toBeGreaterThan(0));
  });

  it('shows every invoice for a debit, with no suggestions request', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Change invoice'));
    expect(await screen.findByLabelText('Link invoice INV-001')).toBeTruthy();
    expect(screen.queryByText('Suggested invoices')).toBeNull();
    expect(
      mockBackend.callsTo('GET', '/api/banking/transactions/12/invoice-suggestions'),
    ).toHaveLength(0);
    await fireEvent.changeText(screen.getByLabelText('Search invoice'), 'nomatch');
    expect(await screen.findByText('No invoices found')).toBeTruthy();
  });

  it('removes the linked invoice', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByLabelText('Change invoice'));
    await fireEvent.press(await screen.findByLabelText('Remove linked invoice'));
    await waitFor(() =>
      expect(mockBackend.callsTo('PUT', '/api/banking/transactions/12/invoice')[0]?.body).toEqual({
        invoice_number: null,
      }),
    );
  });

  it('says when there are no suggestions', async () => {
    await renderScreen((be) => (be.banking.suggestions = []));
    await fireEvent.press(screen.getAllByLabelText('Choose invoice')[0]!);
    expect(await screen.findByText('No suggestions for this transaction')).toBeTruthy();
  });

  it('shows the server message when the invoice is refused', async () => {
    await renderScreen((be) =>
      be.failNext.set('PUT /api/banking/transactions/11/invoice', {
        status: 400,
        body: { error: 'Invoice number does not exist.' },
      }),
    );
    await fireEvent.press(screen.getAllByLabelText('Choose invoice')[0]!);
    await fireEvent.press(await screen.findByLabelText('Link invoice INV-001'));
    expect(await screen.findByText('Invoice number does not exist.')).toBeTruthy();
  });
});
