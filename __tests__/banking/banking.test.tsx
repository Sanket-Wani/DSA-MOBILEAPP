import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BankingScreen } from '@/features/banking/BankingScreen';

import { makeBackend, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;
const mockPush = jest.fn();
const mockPick = jest.fn();

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));
jest.mock('@/lib/upload', () => ({ pickPdf: () => mockPick() }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const YEAR = new Date().getFullYear();

const ACCOUNTS = [
  {
    id: 1,
    bank_name: 'HDFC Bank',
    branch: 'Shivajinagar',
    account_type: 'CA',
    ifsc_code: 'HDFC0000240',
    account_number: '50200012345678',
    account_holder_name: 'Vinayak Associates',
    monthly_statuses: {
      [`${YEAR}-01`]: { status: 'complete', total: 2, filled: 2, progress: 100 },
      [`${YEAR}-02`]: { status: 'partially_complete', total: 4, filled: 1, progress: 25 },
    },
  },
  {
    id: 2,
    bank_name: 'ICICI Bank',
    branch: 'Baner',
    account_type: 'Saving',
    ifsc_code: 'ICIC0000004',
    account_number: '000405001234',
    account_holder_name: 'Mavin Credits',
    monthly_statuses: {},
  },
];

async function renderScreen(setup?: (be: FakeBackend) => void) {
  mockBackend = makeBackend();
  mockBackend.banking.accounts = structuredClone(ACCOUNTS);
  mockBackend.banking.holders = [
    { id: 1, name: 'Mavin Credits' },
    { id: 2, name: 'Vinayak Associates' },
  ];
  setup?.(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <BankingScreen />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockPush.mockReset();
  mockPick.mockReset();
});

describe('Banking dashboard', () => {
  it('shows the web header, holder tabs with counts and the accounts', async () => {
    await renderScreen();
    expect(
      await screen.findByText(
        'Manage registered bank accounts and view monthly statement submission status.',
      ),
    ).toBeTruthy();
    expect(await screen.findByText('HDFC Bank')).toBeTruthy();
    expect(screen.getByText('ICICI Bank')).toBeTruthy();
    expect(screen.getByText('Current')).toBeTruthy();
    expect(screen.getByText('Saving')).toBeTruthy();
    expect(screen.getByText('IFSC: HDFC0000240')).toBeTruthy();
    expect(screen.getByText('Account Holder Name')).toBeTruthy();
    expect(screen.getByText(`${YEAR} Jan`)).toBeTruthy();
    expect(screen.getByText(`${YEAR} Dec`)).toBeTruthy();
    expect(screen.getByRole('tab', { name: /All/ })).toBeTruthy();
  });

  it('filters by holder and drops the holder column', async () => {
    await renderScreen();
    await screen.findByText('HDFC Bank');
    await fireEvent.press(screen.getByRole('tab', { name: /Mavin Credits/ }));
    expect(screen.queryByText('HDFC Bank')).toBeNull();
    expect(screen.getByText('ICICI Bank')).toBeTruthy();
    expect(screen.queryByText('Account Holder Name')).toBeNull();
  });

  it('shows the web empty state for an unused holder', async () => {
    await renderScreen((be) => (be.banking.holders.push({ id: 9, name: 'Nobody' }), undefined));
    await screen.findByText('HDFC Bank');
    await fireEvent.press(screen.getByRole('tab', { name: /Nobody/ }));
    expect(await screen.findByText('No Bank Accounts for "Nobody"')).toBeTruthy();
  });

  it('shows the empty state when no account exists', async () => {
    await renderScreen((be) => (be.banking.accounts = []));
    expect(await screen.findByText('No Bank Accounts Added Yet')).toBeTruthy();
  });

  it('shows Upload Statement only while an account row is selected', async () => {
    await renderScreen();
    await screen.findByText('HDFC Bank');
    expect(screen.queryByLabelText('Upload Statement')).toBeNull();
    await fireEvent.press(screen.getByLabelText('HDFC Bank 50200012345678'));
    expect(screen.getByLabelText('Upload Statement')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('HDFC Bank 50200012345678'));
    expect(screen.queryByLabelText('Upload Statement')).toBeNull();
  });

  it('opens the transactions of the tapped month', async () => {
    await renderScreen();
    await screen.findByText('HDFC Bank');
    await fireEvent.press(screen.getAllByLabelText(`View transactions for ${YEAR} Jan`)[0]!);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/more/banking-transactions',
      params: { accountId: '1', ym: `${YEAR}-01` },
    });
  });

  it('refreshes the accounts', async () => {
    await renderScreen();
    await screen.findByText('HDFC Bank');
    const before = mockBackend.callsTo('GET', '/api/banking/accounts').length;
    await fireEvent.press(screen.getByLabelText('Refresh'));
    await waitFor(() =>
      expect(mockBackend.callsTo('GET', '/api/banking/accounts').length).toBeGreaterThan(before),
    );
  });

  it('shows a generic message with retry on a server error', async () => {
    await renderScreen((be) =>
      be.failNext.set('GET /api/banking/accounts', { status: 500, body: { error: 'SQLITE boom' } }),
    );
    expect(await screen.findByText(/Something went wrong on the server/)).toBeTruthy();
    expect(screen.queryByText(/SQLITE/)).toBeNull();
  });
});

describe('Add Bank', () => {
  const open = async () => {
    await screen.findByText('HDFC Bank');
    await fireEvent.press(screen.getByLabelText('Add Bank'));
  };
  const type = async (label: string, text: string) =>
    fireEvent.changeText(screen.getByLabelText(label), text);
  const pick = async (label: string, option: string) => {
    await fireEvent.press(screen.getByLabelText(label));
    await fireEvent.press(await screen.findByRole('radio', { name: option }));
  };

  it('validates in the web order before calling the server', async () => {
    await renderScreen();
    await open();
    await fireEvent.press(screen.getByLabelText('Save Bank'));
    expect(await screen.findByText('Please select Bank Name.')).toBeTruthy();
    expect(mockBackend.callsTo('POST', '/api/banking/accounts')).toHaveLength(0);
  });

  it('registers a bank account and shows the web success message', async () => {
    await renderScreen();
    await open();
    await pick('Bank Name *', 'Axis Bank');
    await type('Bank Branch *', 'Baner');
    await type('IFSC Code *', 'utib0000001');
    await type('Account Number *', '918020011122');
    await pick('Account Holder Name *', 'Mavin Credits');
    await fireEvent.press(screen.getByLabelText('Save Bank'));
    expect(
      await screen.findByText('Bank account "Axis Bank - 918020011122" registered successfully.'),
    ).toBeTruthy();
    expect(mockBackend.callsTo('POST', '/api/banking/accounts')[0]?.body).toEqual({
      bank_name: 'Axis Bank',
      branch: 'Baner',
      account_type: 'CA',
      ifsc_code: 'UTIB0000001',
      account_number: '918020011122',
      account_holder_name: 'Mavin Credits',
    });
    await waitFor(() => expect(screen.queryByText('New Bank Account')).toBeNull());
  });

  it('shows the server message for a duplicate account', async () => {
    await renderScreen();
    await open();
    await pick('Bank Name *', 'HDFC Bank');
    await type('Bank Branch *', 'Pune');
    await type('IFSC Code *', 'HDFC0000240');
    await type('Account Number *', '50200012345678');
    await pick('Account Holder Name *', 'Mavin Credits');
    await fireEvent.press(screen.getByLabelText('Save Bank'));
    expect(
      await screen.findByText(
        'A bank account with this Account Number and IFSC Code already exists.',
      ),
    ).toBeTruthy();
  });

  it('asks for the bank name when Other is chosen', async () => {
    await renderScreen();
    await open();
    await pick('Bank Name *', 'Other Bank...');
    expect(screen.getByLabelText('Specify Bank Name')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Save Bank'));
    expect(await screen.findByText('Please specify Bank Name.')).toBeTruthy();
  });

  it('adds an account holder and selects it', async () => {
    await renderScreen();
    await open();
    await pick('Account Holder Name *', '+ Add Account Holder');
    await type('New Account Holder Name', 'New Holder Co');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() =>
      expect(mockBackend.callsTo('POST', '/api/banking/account-holders')[0]?.body).toEqual({
        name: 'New Holder Co',
      }),
    );
    expect(await screen.findByLabelText('Account Holder Name *')).toBeTruthy();
    expect(screen.getAllByText('New Holder Co').length).toBeGreaterThan(0);
  });

  it('asks for a name before saving a holder', async () => {
    await renderScreen();
    await open();
    await pick('Account Holder Name *', '+ Add Account Holder');
    await fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Please enter Account Holder Name.')).toBeTruthy();
  });

  it('closes and clears the form', async () => {
    await renderScreen();
    await open();
    expect(screen.getByText('New Bank Account')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Close Form'));
    expect(screen.queryByText('New Bank Account')).toBeNull();
  });
});

describe('Upload Statement', () => {
  const PDF = {
    ok: true,
    part: { uri: 'file:///c/s.pdf', name: 's.pdf', type: 'application/pdf' },
    size: 2048,
  };
  const start = async (outcome?: { status: number; body: unknown }) => {
    await renderScreen((be) => {
      if (outcome) be.banking.statement = outcome;
    });
    await screen.findByText('HDFC Bank');
    await fireEvent.press(screen.getByLabelText('HDFC Bank 50200012345678'));
    await fireEvent.press(screen.getByLabelText('Upload Statement'));
    expect(await screen.findByText('Target Bank Account:')).toBeTruthy();
  };
  const choose = async () => {
    mockPick.mockResolvedValue(PDF);
    await fireEvent.press(screen.getByLabelText('Select Bank Statement PDF'));
    await screen.findByText('s.pdf');
  };

  it('confirms the target account and keeps Upload disabled until a file is chosen', async () => {
    await start();
    expect(screen.getByText('Supports Axis, BOB, HDFC, and ICICI Bank statements')).toBeTruthy();
    expect(screen.getByLabelText('Upload & Process').props.accessibilityState.disabled).toBe(true);
    await choose();
    expect(screen.getByText('2.0 KB — Tap to change file')).toBeTruthy();
    expect(screen.getByLabelText('Upload & Process').props.accessibilityState.disabled).toBeFalsy();
  });

  it('shows the picker message for a non-PDF file', async () => {
    await start();
    mockPick.mockResolvedValue({ ok: false, message: 'Only PDF files are supported.' });
    await fireEvent.press(screen.getByLabelText('Select Bank Statement PDF'));
    expect(await screen.findByText('Only PDF statements are supported.')).toBeTruthy();
  });

  it('imports and offers See Transactions for the updated month', async () => {
    await start();
    await choose();
    await fireEvent.press(screen.getByLabelText('Upload & Process'));
    expect(await screen.findByText('Bank Statement Uploaded Successfully')).toBeTruthy();
    expect(screen.getByText('Monthly status updated to Complete for 2026-04.')).toBeTruthy();
    expect(
      mockBackend.callsTo('POST', '/api/banking/accounts/1/upload-statement')[0]?.params,
    ).toBeUndefined();
    await fireEvent.press(screen.getByText('See Transactions'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/more/banking-transactions',
      params: { accountId: '1', ym: '2026-04' },
    });
  });

  it('asks about duplicates and then uploads with skip_duplicates', async () => {
    await start({
      status: 409,
      body: { status: 'duplicates_detected', duplicate_count: 4, imported_count: 6 },
    });
    await choose();
    await fireEvent.press(screen.getByLabelText('Upload & Process'));
    expect(await screen.findByText('Duplicate Transactions Detected')).toBeTruthy();
    expect(screen.getByText(/4 duplicate transactions/)).toBeTruthy();
    expect(screen.getByText(/import only the 6/)).toBeTruthy();
    mockBackend.banking.statement = {
      status: 200,
      body: { status: 'success', imported_count: 6, months_updated: [] },
    };
    await fireEvent.press(screen.getByText('Skip Duplicates and Upload'));
    expect(await screen.findByText('Bank Statement Uploaded Successfully')).toBeTruthy();
    expect(
      mockBackend.callsTo('POST', '/api/banking/accounts/1/upload-statement')[1]?.params,
    ).toEqual({
      skip_duplicates: 'true',
    });
  });

  it('says when every transaction already exists', async () => {
    await start({ status: 200, body: { status: 'all_duplicates', duplicate_count: 9 } });
    await choose();
    await fireEvent.press(screen.getByLabelText('Upload & Process'));
    expect(await screen.findByText('Statement Already Imported')).toBeTruthy();
    expect(screen.getByText(/All 9 transactions in this statement already exist/)).toBeTruthy();
  });

  it('blocks on a balance gap and shows the range and the difference', async () => {
    await start({
      status: 422,
      body: {
        status: 'gap_detected',
        gap_details: {
          missing_from_date: '2026-03-01',
          missing_to_date: '2026-03-31',
          difference: 1234.5,
          reason: 'Opening balance does not match.',
        },
      },
    });
    await choose();
    await fireEvent.press(screen.getByLabelText('Upload & Process'));
    expect(await screen.findByText('Missing Transactions Detected')).toBeTruthy();
    expect(screen.getByText('Opening balance does not match.')).toBeTruthy();
    expect(screen.getByText('2026-03-01 to 2026-03-31')).toBeTruthy();
    expect(screen.getByText('1,234.50')).toBeTruthy();
  });

  it('shows the server message when the statement cannot be read', async () => {
    await start({ status: 400, body: { error: 'Unsupported bank statement format.' } });
    await choose();
    await fireEvent.press(screen.getByLabelText('Upload & Process'));
    expect(await screen.findByText('Unsupported bank statement format.')).toBeTruthy();
    expect(screen.getByText('Upload Bank Statement')).toBeTruthy();
  });
});
