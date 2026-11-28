import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FileLoggedInScreen } from '@/features/fileLoggedIn/FileLoggedInScreen';

import { makeBackend, makeFile, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));

// Sample entries are a development-build feature (see sample.test.tsx); this suite runs as staging.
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

async function renderScreen(files = Array.from({ length: 12 }, (_, i) => makeFile(i + 1))) {
  mockBackend = makeBackend(files);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <FileLoggedInScreen />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('Demo Company 1');
}

const press = (name: string | RegExp, index = 0) =>
  fireEvent.press(screen.getAllByRole('button', { name })[index]!);
const type = (label: string, text: string, index = 0) =>
  fireEvent.changeText(screen.getAllByLabelText(label)[index]!, text);
const pick = async (field: string, option: string, index = 0) => {
  await press(field, index);
  await fireEvent.press(screen.getByRole('radio', { name: option }));
};

describe('list', () => {
  it('shows the web blocks for each record', async () => {
    await renderScreen();
    const card = screen.getByLabelText('File 26HL0001, Demo Company 1, Home Loan');
    for (const text of [
      'Home Loan',
      '04 Jan 2026',
      '26HL0001',
      'Demo Company 1',
      'Client: Client 1',
      'Anil Kumar',
      'HDFC Bank',
      'Manager 1',
    ]) {
      expect(within(card).getAllByText(text).length).toBeGreaterThan(0);
    }
    expect(within(card).getByText('Mavin Credits (C1)')).toBeOnTheScreen();
    expect(within(card).getByText('GSTN: 27ABCDE1001F1Z5')).toBeOnTheScreen();
    expect(within(card).getByRole('button', { name: 'Edit file 26HL0001' })).toBeOnTheScreen();
  });

  it('falls back to "Unregistered" and shows Source only when present', async () => {
    await renderScreen();
    const two = screen.getByLabelText('File 26HL0002, Demo Company 2, Home Loan');
    expect(within(two).getByText('GSTN: Unregistered')).toBeOnTheScreen();
    expect(within(two).queryByText(/Source:/)).toBeNull();
    const three = screen.getByLabelText('File 26HL0003, Demo Company 3, Home Loan');
    expect(within(three).getByText('Source: Walk-in')).toBeOnTheScreen();
  });

  it('requests 10 per page and paginates', async () => {
    await renderScreen();
    expect(mockBackend.callsTo('GET', '/api/files')[0]?.params).toMatchObject({
      page: 1,
      limit: 10,
      status: 'All',
    });
    expect(screen.getByText(/records/)).toHaveTextContent('Showing 1 to 10 of 12 records');
    expect(screen.queryByText('Demo Company 11')).toBeNull();

    await press('Next page');
    expect(await screen.findByText('Demo Company 11')).toBeOnTheScreen();
    expect(screen.getByText(/records/)).toHaveTextContent('Showing 11 to 12 of 12 records');
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeEnabled();
  });

  it('hides pagination for a single page', async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    expect(screen.queryByText(/records/)).toBeNull();
  });

  it('searches (debounced), resets to page 1 and can be cleared', async () => {
    await renderScreen();
    await press('Next page');
    await screen.findByText('Demo Company 11');

    await type('Search files', 'Company 12');
    await waitFor(() =>
      expect(mockBackend.callsTo('GET', '/api/files').at(-1)?.params).toMatchObject({
        search: 'Company 12',
        page: 1,
      }),
    );
    expect(await screen.findByText('Demo Company 12')).toBeOnTheScreen();
    expect(screen.queryByText('Demo Company 1')).toBeNull();

    await press('Clear');
    expect(await screen.findByText('Demo Company 1')).toBeOnTheScreen();
  });

  it('filters by firm and bank, resetting the page', async () => {
    await renderScreen([
      makeFile(1),
      makeFile(2, {
        firm_id: 2,
        firm_name: 'Vinayak Associates',
        bank_id: 2,
        bank_name: 'ICICI Bank',
      }),
    ]);
    await pick('Firm', 'Vinayak Associates');
    await waitFor(() => expect(screen.queryByText('Demo Company 1')).toBeNull());
    expect(screen.getByText('Demo Company 2')).toBeOnTheScreen();
    expect(mockBackend.callsTo('GET', '/api/files').at(-1)?.params).toMatchObject({
      firm_id: '2',
      page: 1,
    });

    await pick('Firm', 'All Firms');
    await pick('Bank', 'HDFC Bank');
    await waitFor(() => expect(screen.queryByText('Demo Company 2')).toBeNull());
    expect(mockBackend.callsTo('GET', '/api/files').at(-1)?.params).toMatchObject({ bank_id: '1' });
  });

  it('shows the empty state with the web hints', async () => {
    mockBackend = makeBackend([]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={metrics}>
          <FileLoggedInScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText('No file records found')).toBeOnTheScreen();
    expect(
      screen.getByText('Click "New File Entry" above to register the first client loan file.'),
    ).toBeOnTheScreen();
  });

  it('shows a generic error with retry on a server failure, never the raw text', async () => {
    mockBackend = makeBackend([makeFile(1)]);
    mockBackend.failNext.set('GET /api/files', {
      status: 500,
      body: { error: 'SQLITE_ERROR boom' },
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={metrics}>
          <FileLoggedInScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/Something went wrong on the server/)).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).toBeNull();
    await press(/retry|try again/i);
    expect(await screen.findByText('Demo Company 1')).toBeOnTheScreen();
  });

  it('hides files already in Disbursement', async () => {
    await renderScreen([makeFile(1), makeFile(2, { status: 'Disburse' })]);
    expect(screen.queryByText('Demo Company 2')).toBeNull();
  });
});

describe('empty master data', () => {
  it('explains an empty dropdown instead of showing a blank sheet, and flags the required fields', async () => {
    mockBackend = makeBackend([makeFile(1)]);
    mockBackend.master.salesMembers = [];
    mockBackend.master.banks = [];
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={metrics}>
          <FileLoggedInScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    await screen.findByText('Demo Company 1');
    await press('New File Entry');
    await press('Sales member');
    expect(screen.getByText(/No sales member options are set up yet/)).toBeOnTheScreen();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('shows options when the lists have data', async () => {
    await renderScreen();
    await press('New File Entry');
    await press('Bank', 1);
    expect(screen.getByRole('radio', { name: 'HDFC Bank' })).toBeOnTheScreen();
    expect(screen.queryByText(/options are set up yet/)).toBeNull();
  });
});

describe('New File Entry', () => {
  const fillValid = async () => {
    await type('Company name', 'Acme Traders');
    await type('Client name', 'Raj Mehta');
    await type('Code', 'K9');
    await type('Bank member', 'Mr Shah');
  };

  it('opens with the web defaults, a server-previewed id, and toggles closed', async () => {
    await renderScreen();
    await press('New File Entry');
    expect(screen.getByRole('button', { name: 'Close Entry Form' })).toBeOnTheScreen();
    for (const label of [
      'Product',
      'Date',
      'File id',
      'Company name',
      'Client name',
      'GSTN',
      'Code',
      'Case source',
      'Bank member',
    ]) {
      expect(screen.getAllByLabelText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete File' })).toBeNull();
    expect(screen.getByLabelText('Product')).toHaveAccessibilityValue({ text: 'HL - Home Loan' });
    expect(screen.getByLabelText('Date').props.value).toMatch(/^\d{2} \w{3} \d{4}$/);
    expect(screen.getByLabelText('Date').props.editable).toBe(false);
    await waitFor(() => expect(screen.getByLabelText('File id').props.value).toBe('26HL201'));

    await press('Close Entry Form');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('re-previews the id when a bank is added', async () => {
    await renderScreen();
    await press('New File Entry');
    await press('Add another bank');
    await waitFor(() => expect(screen.getByLabelText('File id').props.value).toBe('26HL202'));
    expect(mockBackend.callsTo('GET', '/api/files/preview-id').at(-1)?.params).toEqual({
      productId: '1',
      count: 2,
    });
    expect(screen.getAllByLabelText('Bank member')).toHaveLength(2);
    await press('Remove this bank');
    expect(screen.getAllByLabelText('Bank member')).toHaveLength(1);
  });

  it('lists missing fields and sends nothing', async () => {
    await renderScreen();
    await press('New File Entry');
    await press('Save');
    expect(
      await screen.findByText(
        'Please fill in required fields: Company Name, Client Name, Code, Bank Manager Name',
      ),
    ).toBeOnTheScreen();
    expect(mockBackend.callsTo('POST', '/api/files')).toHaveLength(0);
  });

  it('creates the file with the web payload, shows the message and refreshes the list', async () => {
    await renderScreen();
    await press('New File Entry');
    await fillValid();
    await type('GSTN', '27abcde1234f1z5');
    await pick('Sales member', 'Sunita Rao');
    await pick('Bank', 'ICICI Bank', 1); // index 1: the form's Bank (0 is the toolbar filter)
    await press('Save');

    expect(await screen.findByText(/created successfully/)).toBeOnTheScreen();
    expect(mockBackend.callsTo('POST', '/api/files')[0]?.body).toEqual({
      company_name: 'Acme Traders',
      gst_no: '27ABCDE1234F1Z5',
      client_name: 'Raj Mehta',
      client_email: '',
      client_phone: '',
      product_id: 1,
      firm_id: 1,
      sales_member_id: 2,
      code: 'K9',
      source: '',
      status: 'WIP (Work in Progress)',
      banks: [{ bank_id: 2, bank_manager_name: 'Mr Shah', sanction_loan_amount: 0 }],
    });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(await screen.findByText('Acme Traders')).toBeOnTheScreen();
    await press('Dismiss');
    expect(screen.queryByText(/created successfully/)).toBeNull();
  });

  it('shows the server message on a conflict and keeps the form', async () => {
    await renderScreen();
    await press('New File Entry');
    await fillValid();
    mockBackend.failNext.set('POST /api/files', {
      status: 409,
      body: { error: 'Duplicate file code' },
    });
    await press('Save');
    expect(await screen.findByText('Duplicate file code')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  });

  it('never shows raw text for a server error', async () => {
    await renderScreen();
    await press('New File Entry');
    await fillValid();
    mockBackend.failNext.set('POST /api/files', {
      status: 500,
      body: { error: 'SQLITE_CONSTRAINT x' },
    });
    await press('Save');
    expect(await screen.findByText(/Something went wrong on the server/)).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).toBeNull();
  });
});

describe('Edit', () => {
  it('loads the record in place with Update and Delete File, and closes on a second tap', async () => {
    await renderScreen([makeFile(1, { client_phone: '98200' }), makeFile(2)]);
    await press('Edit file 26HL0001');
    expect(await screen.findByRole('button', { name: 'Update' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Delete File' })).toBeOnTheScreen();
    expect(screen.getByText('Editing')).toBeOnTheScreen();
    expect(screen.getByLabelText('Company name').props.value).toBe('Demo Company 1');
    expect(screen.getByLabelText('File id').props.value).toBe('26HL0001');
    // The other record is still a normal card.
    expect(screen.getByLabelText('File 26HL0002, Demo Company 2, Home Loan')).toBeOnTheScreen();

    await press('Edit file 26HL0001');
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull();
  });

  it('updates with PUT keeping the hidden email, phone, status and sanction amount', async () => {
    await renderScreen([makeFile(1, { client_phone: '98200', status: 'Query' })]);
    await press('Edit file 26HL0001');
    await screen.findByRole('button', { name: 'Update' });
    await type('Company name', 'Renamed Co');
    await press('Update');

    expect(await screen.findByText('File "26-HL-0001" updated successfully.')).toBeOnTheScreen();
    const put = mockBackend.callsTo('PUT', '/api/files/26-HL-0001')[0];
    expect(put?.body).toMatchObject({
      company_name: 'Renamed Co',
      client_email: 'client1@example.test',
      client_phone: '98200',
      status: 'Query',
      banks: [{ bank_id: 1, bank_manager_name: 'Manager 1', sanction_loan_amount: 500000 }],
    });
    expect(await screen.findByText('Renamed Co')).toBeOnTheScreen();
  });

  it('asks before deleting, then deletes with the server message', async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    await press('Edit file 26HL0001');
    await press('Delete File');
    expect(screen.getByText(/This cannot be undone/)).toBeOnTheScreen();
    expect(mockBackend.callsTo('DELETE', '/api/files')).toHaveLength(0);

    await press('Delete');
    expect(await screen.findByText('File 26-HL-0001 deleted')).toBeOnTheScreen();
    expect(mockBackend.callsTo('DELETE', '/api/files/26-HL-0001')).toHaveLength(1);
    await waitFor(() => expect(screen.queryByText('Demo Company 1')).toBeNull());
  });

  it('shows an error when the record cannot be opened', async () => {
    await renderScreen([makeFile(1)]);
    mockBackend.failNext.set('GET /api/files/26-HL-0001', {
      status: 404,
      body: { error: 'File not found' },
    });
    await press('Edit file 26HL0001');
    expect(await screen.findByText('File not found')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull();
  });
});

describe('Log in note', () => {
  const open = async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    await press('Log in');
  };
  const tab = (name: string) => screen.getByRole('tab', { name });

  it('opens the note with six titles and Documents selected; one note at a time', async () => {
    await open();
    expect(screen.getByLabelText('Log in note')).toBeOnTheScreen();
    for (const t of [
      'Documents',
      'Login',
      'Personal Discussion',
      'Legal',
      'Valuation',
      'Sanction',
    ]) {
      expect(tab(t)).toBeOnTheScreen();
    }
    expect(tab('Documents').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByText('Individual Documents')).toBeOnTheScreen();

    await press('Log in', 1); // the second record's button
    expect(screen.getAllByLabelText('Log in note')).toHaveLength(1);
    await press('Log in', 1);
    expect(screen.queryByLabelText('Log in note')).toBeNull();
  });

  it('shows Disbursement disabled', async () => {
    await open();
    expect(screen.getAllByRole('button', { name: 'Disbursement' })[0]).toBeDisabled();
  });

  it('adds and removes co-borrowers and ticks documents', async () => {
    await open();
    await press('+ Add Co-borrower');
    expect(screen.getByLabelText('Co-borrower 1 name')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'PAN Card (Co-borrower 1)' }));
    expect(screen.getByRole('checkbox', { name: 'PAN Card (Co-borrower 1)' })).toBeChecked();
    await type('Co-borrower 1 name', 'Asha');
    expect(screen.getByLabelText('Co-borrower 1 name').props.value).toBe('Asha');

    await press('Remove Co-borrower 1');
    expect(screen.queryByLabelText('Co-borrower 1 name')).toBeNull();
    expect(screen.getByLabelText('Borrower name')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Remove Borrower' })).toBeNull();
  });

  it('marks a product document Submitted', async () => {
    await open();
    // one "Submitted" is the column header; ticking a document adds the tag
    expect(screen.getAllByText('Submitted')).toHaveLength(1);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Property Title Deed' }));
    expect(screen.getAllByText('Submitted')).toHaveLength(2);
  });

  it('adds a query as you type, with the Document needed switch, and removes it', async () => {
    await open();
    await fireEvent.press(tab('Personal Discussion'));
    expect(screen.getByLabelText('Personal Discussion section')).toBeOnTheScreen();
    await press('+ Add query');
    await type('New query', 'Salary slip missing');
    await fireEvent.press(screen.getByRole('radio', { name: 'No' }));
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');

    expect(screen.getByText(/Salary slip missing/)).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'No' })).toBeChecked();
    // typed query keeps the PD dot red (progress) until Completed is ticked
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Completed' }));
    expect(tab('Personal Discussion').props.accessibilityHint).toBe('Completed');

    await press('Remove query 1');
    expect(screen.queryByText(/Salary slip missing/)).toBeNull();
  });

  it('removes a query whose text is cleared', async () => {
    await open();
    await fireEvent.press(tab('Legal'));
    await press('+ Add query');
    await type('New query', 'x');
    await type('New query', '');
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');
    expect(screen.queryByRole('button', { name: 'Remove query 1' })).toBeNull();
  });

  it('Login panel: a single "Login complete" checkbox drives the Login dot', async () => {
    await open();
    await fireEvent.press(tab('Login'));
    expect(tab('Login').props.accessibilityHint).toBe('Incomplete');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Login complete' }));
    expect(tab('Login').props.accessibilityHint).toBe('Completed');
  });

  it('Sanction panel: In-principle amount and Final amount, grouped as typed', async () => {
    await open();
    await fireEvent.press(tab('Sanction'));
    expect(screen.getByText('In-principle Sanction')).toBeOnTheScreen();
    await type('In-principle amount :-', '1000000');
    expect(screen.getByLabelText('In-principle amount :-').props.value).toBe('10,00,000');
    expect(tab('Sanction').props.accessibilityHint).toBe('Incomplete');

    await fireEvent.press(screen.getByRole('tab', { name: 'Final' }));
    expect(screen.getByText('Final Sanction')).toBeOnTheScreen();
    await type('Final sanction amount :-', '900000');
    expect(tab('Sanction').props.accessibilityHint).toBe('Completed');

    // above the cap is ignored
    await type('Final sanction amount :-', '10,00,00,001');
    expect(screen.getByLabelText('Final sanction amount :-').props.value).toBe('9,00,000');
  });

  it('Documents tab lists queries from other tabs and ticking them updates that stage', async () => {
    await open();
    await fireEvent.press(tab('Valuation'));
    await press('+ Add query');
    await type('New query', 'Get valuation report');
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');

    await fireEvent.press(tab('Documents'));
    const box = screen.getByRole('checkbox', { name: 'Get valuation report (Valuation)' });
    await fireEvent.press(box);
    expect(
      screen.getByRole('checkbox', { name: 'Get valuation report (Valuation)' }),
    ).toBeChecked();
    // Last open query ticked -> Valuation's Completed is ticked too
    await fireEvent.press(tab('Valuation'));
    expect(screen.getByRole('checkbox', { name: 'Completed' })).toBeChecked();
    expect(tab('Valuation').props.accessibilityHint).toBe('Completed');
  });

  it('turns the Log in button green only when every title is complete', async () => {
    await open();
    const color = () =>
      StyleOf(screen.getAllByRole('button', { name: 'Log in' })[0]!).backgroundColor;
    expect(color()).toBe('#d23f38');

    // Documents: tick everything on the first (Borrower) column and the four product documents
    for (const d of ['Aadhar Card', 'PAN Card', 'GSTN']) {
      await fireEvent.press(screen.getByRole('checkbox', { name: `${d} (Borrower)` }));
    }
    for (const d of [
      'Bank Statement (last 6 months)',
      'Income Tax Returns (last 2 years)',
      'Property Title Deed',
      'Salary Slips / Business Proof',
    ]) {
      await fireEvent.press(screen.getByRole('checkbox', { name: d }));
    }
    await fireEvent.press(tab('Login'));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Login complete' }));
    for (const t of ['Personal Discussion', 'Legal', 'Valuation']) {
      await fireEvent.press(tab(t));
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Completed' }));
    }
    expect(color()).toBe('#d23f38');
    await fireEvent.press(tab('Sanction'));
    await type('In-principle amount :-', '5000');
    await fireEvent.press(screen.getByRole('tab', { name: 'Final' }));
    await type('Final sanction amount :-', '4000');
    expect(color()).toBe('#2f9e57');
  });

  it('keeps each file’s note data separate and sends nothing to the server', async () => {
    await open();
    const before = mockBackend.calls.length;
    await press('+ Add Co-borrower');
    await fireEvent.press(tab('Login'));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Login complete' }));
    await press('Log in', 1);
    expect(tab('Login').props.accessibilityHint).toBe('Incomplete'); // file 2 is untouched
    expect(mockBackend.calls.slice(before).filter((c) => c.method !== 'GET')).toHaveLength(0);
    expect(mockBackend.calls.slice(before)).toHaveLength(0);
  });
});

/** Flattened style of a host element (RN style arrays / functions resolved). */
function StyleOf(element: { props: { style?: unknown } }): Record<string, unknown> {
  const flat = (s: unknown): Record<string, unknown> =>
    Array.isArray(s)
      ? Object.assign({}, ...s.map(flat))
      : s && typeof s === 'object'
        ? (s as Record<string, unknown>)
        : {};
  return flat(element.props.style);
}

describe('dropdown menu and tap-outside', () => {
  const touch = async (el: Parameters<typeof fireEvent>[0], from: number, to: number) => {
    await fireEvent(el, 'touchStart', { nativeEvent: { pageX: 50, pageY: from } });
    await fireEvent(el, 'touchEnd', { nativeEvent: { pageX: 50, pageY: to } });
  };

  it('opens a dropdown menu and closes it on a tap outside, without choosing', async () => {
    await renderScreen();
    await press('Firm');
    expect(screen.getByRole('radio', { name: 'Vinayak Associates' })).toBeOnTheScreen();
    await press('Close'); // the backdrop behind the menu
    expect(screen.queryByRole('radio', { name: 'Vinayak Associates' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Firm' })).toHaveAccessibilityValue({
      text: 'All Firms',
    });
  });

  it('closes the open edit form when you tap elsewhere, but not when you scroll', async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    await press('Edit file 26HL0001');
    await screen.findByRole('button', { name: 'Update' });

    const other = screen.getByText('Demo Company 2');
    await touch(other, 100, 220); // a drag (scroll) must not close it
    expect(screen.getByRole('button', { name: 'Update' })).toBeOnTheScreen();

    await touch(other, 100, 102); // a tap
    expect(screen.queryByRole('button', { name: 'Update' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit file 26HL0001' })).toBeOnTheScreen();
  });

  it('keeps the form open for taps inside it', async () => {
    await renderScreen([makeFile(1)]);
    await press('Edit file 26HL0001');
    await screen.findByRole('button', { name: 'Update' });
    await touch(screen.getByLabelText('Company name'), 100, 100);
    expect(screen.getByRole('button', { name: 'Update' })).toBeOnTheScreen();
  });

  it('closes the New File Entry form on a tap elsewhere too', async () => {
    await renderScreen([makeFile(1)]);
    await press('New File Entry');
    await touch(screen.getByText('Demo Company 1'), 100, 100);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});

describe('Log in note closes on a tap elsewhere', () => {
  const touch = async (el: Parameters<typeof fireEvent>[0], from: number, to: number) => {
    await fireEvent(el, 'touchStart', { nativeEvent: { pageX: 50, pageY: from } });
    await fireEvent(el, 'touchEnd', { nativeEvent: { pageX: 50, pageY: to } });
  };

  it('closes on a tap outside the card, stays open for a scroll or a tap inside it', async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    await press('Log in');
    expect(screen.getByLabelText('Log in note')).toBeOnTheScreen();

    await touch(screen.getByText('Demo Company 2'), 100, 230); // scroll
    expect(screen.getByLabelText('Log in note')).toBeOnTheScreen();

    await touch(screen.getByLabelText('Log in note'), 100, 100); // inside the note
    expect(screen.getByLabelText('Log in note')).toBeOnTheScreen();

    await touch(screen.getByText('Demo Company 2'), 100, 101); // outside
    expect(screen.queryByLabelText('Log in note')).toBeNull();
  });
});

describe('Disbursement note', () => {
  const GREY = '#cbd5e1';
  const RED = '#d23f38';
  const GREEN = '#2f9e57';
  const disbColor = () =>
    StyleOf(screen.getAllByRole('button', { name: 'Disbursement' })[0]!).backgroundColor;
  const tab = (name: string) => screen.getByRole('tab', { name });

  const setFinal = async (amount: string) => {
    await press('Log in');
    await fireEvent.press(tab('Sanction'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Final' }));
    await type('Final sanction amount :-', amount);
    await press('Log in'); // close the Log in note
  };

  it('is disabled until a final sanction amount exists, then red', async () => {
    await renderScreen([makeFile(1)]);
    expect(disbColor()).toBe(GREY);
    expect(screen.getByRole('button', { name: 'Disbursement' })).toBeDisabled();
    await setFinal('50000');
    expect(screen.getByRole('button', { name: 'Disbursement' })).toBeEnabled();
    expect(disbColor()).toBe(RED);
  });

  it('shows the total and remaining, records entries, and turns green when fully disbursed', async () => {
    await renderScreen([makeFile(1)]);
    await setFinal('50000');
    await press('Disbursement');
    expect(screen.getByLabelText('Disbursement note')).toBeOnTheScreen();
    expect(screen.getAllByText('50,000').length).toBeGreaterThanOrEqual(2); // total and remaining

    await press('+ Add');
    await type('Amount', '20000');
    expect(screen.getByLabelText('Amount').props.value).toBe('20,000');
    // saved as typed: remaining 30,000, total 20,000
    expect(screen.getByText('30,000', { exact: true })).toBeOnTheScreen();
    expect(disbColor()).toBe(RED);

    // above what is left is refused with the web's message
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');
    await press('+ Add');
    await type('Amount', '40000');
    expect(await screen.findByText('Amount exceeds the remaining 30,000.')).toBeOnTheScreen();

    await type('Amount', '30000');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');
    expect(screen.queryByRole('button', { name: '+ Add' })).toBeNull(); // nothing left to add
    expect(disbColor()).toBe(GREEN);
  });

  it('locks the final sanction amount once a disbursement is recorded', async () => {
    await renderScreen([makeFile(1)]);
    await setFinal('1000');
    await press('Disbursement');
    await press('+ Add');
    await type('Amount', '500');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');

    await press('Log in');
    await fireEvent.press(tab('Sanction'));
    await fireEvent.press(screen.getByRole('tab', { name: 'Final' }));
    expect(screen.getByLabelText('Final sanction amount :-').props.editable).toBe(false);
  });

  it('edits and deletes an entry', async () => {
    await renderScreen([makeFile(1)]);
    await setFinal('1000');
    await press('Disbursement');
    await press('+ Add');
    await type('Amount', '400');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');

    await press(/Edit entry .* 400/);
    await type('Amount', '700');
    expect(screen.getByText('300', { exact: true })).toBeOnTheScreen(); // remaining
    await press('Delete entry');
    expect(screen.queryByRole('button', { name: /Edit entry/ })).toBeNull();
    expect(screen.getByText('+ Add')).toBeOnTheScreen();
  });

  it('shows one note at a time and closes on a tap elsewhere', async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    await setFinal('1000');
    await press('Disbursement');
    expect(screen.getAllByLabelText('Disbursement note')).toHaveLength(1);
    await press('Log in');
    expect(screen.queryByLabelText('Disbursement note')).toBeNull();
    expect(screen.getByLabelText('Log in note')).toBeOnTheScreen();
  });
});
