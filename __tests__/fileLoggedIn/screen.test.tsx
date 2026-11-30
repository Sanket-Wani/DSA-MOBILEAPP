import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FileLoggedInScreen } from '@/features/fileLoggedIn/FileLoggedInScreen';

import { FILE_TABS } from '@/features/fileLoggedIn/tabs';
import * as upload from '@/lib/upload';

import { makeBackend, makeFile, type FakeBackend } from '../helpers/fakeBackend';

const IN_PROCESS = FILE_TABS[0]!.statuses.join(',');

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

/**
 * A record shows only its summary until tapped. Small lists are opened here so a test can reach
 * Edit and the journey; the 12-record default stays closed.
 */
async function renderScreen(
  files = Array.from({ length: 12 }, (_, i) => makeFile(i + 1)),
  expand = files.length <= 3,
) {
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
  if (expand) await openAll();
}

/** Opens the details of the first record (only one record is open at a time). */
async function openAll() {
  const [first] = screen.queryAllByRole('button', { name: /^Show details of/ });
  if (first) await fireEvent.press(first);
}
const openCard = (company: string) =>
  fireEvent.press(screen.getByRole('button', { name: `Show details of ${company}` }));

const press = (name: string | RegExp, index = 0) =>
  fireEvent.press(screen.getAllByRole('button', { name })[index]!);
const type = (label: string, text: string, index = 0) =>
  fireEvent.changeText(screen.getAllByLabelText(label)[index]!, text);
const pick = async (field: string, option: string, index = 0) => {
  await press(field, index);
  await fireEvent.press(screen.getByRole('radio', { name: option }));
};

describe('list', () => {
  it('shows only the summary until a record is tapped, then its details', async () => {
    await renderScreen();
    const card0 = screen.getByLabelText('File 26HL0001, Demo Company 1, Home Loan');
    expect(within(card0).getByText('Demo Company 1')).toBeOnTheScreen();
    expect(within(card0).getByText('Client rep: Client 1')).toBeOnTheScreen();
    expect(within(card0).getByText('GSTN: 27ABCDE1001F1Z5')).toBeOnTheScreen();
    expect(within(card0).queryByText('Mavin Credits')).toBeNull();
    expect(within(card0).queryByRole('button', { name: /^Edit file/ })).toBeNull();
    expect(within(card0).queryByLabelText('File journey')).toBeNull();

    await openCard('Demo Company 1');
    expect(within(card0).getByText('Mavin Credits')).toBeOnTheScreen();
    expect(within(card0).getByRole('button', { name: /^Edit file/ })).toBeOnTheScreen();
    expect(within(card0).getByLabelText('File journey')).toBeOnTheScreen();
    // another record stays closed
    expect(screen.queryAllByLabelText('File journey')).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Hide details of Demo Company 1' }));
    expect(within(card0).queryByText('Mavin Credits')).toBeNull();
  });

  it('shows the web blocks for each record', async () => {
    await renderScreen();
    await openCard('Demo Company 1');
    const card = screen.getByLabelText('File 26HL0001, Demo Company 1, Home Loan');
    // The summary (client rep, GSTN) stays; the details add the firm and bank with their reps.
    for (const text of [
      'Demo Company 1',
      'Client rep: Client 1',
      'GSTN: 27ABCDE1001F1Z5',
      'Mavin Credits',
      'Our rep: Anil Kumar',
      'HDFC Bank',
      'Bank rep: Manager 1',
    ]) {
      expect(within(card).getAllByText(text).length).toBeGreaterThan(0);
    }
    expect(within(card).getByRole('button', { name: 'Edit file 26HL0001' })).toBeOnTheScreen();
  });

  it('falls back to "Unregistered" and shows Source only when present', async () => {
    await renderScreen();
    await openCard('Demo Company 2');
    const two = screen.getByLabelText('File 26HL0002, Demo Company 2, Home Loan');
    expect(within(two).getByText('GSTN: Unregistered')).toBeOnTheScreen();
    expect(within(two).queryByText(/Source:/)).toBeNull();
    const three = screen.getByLabelText('File 26HL0003, Demo Company 3, Home Loan');
    expect(within(three).getByText('Source: Walk-in')).toBeOnTheScreen();
  });

  it('loads every record, with no pages', async () => {
    // More than one server page (it returns at most 100 at a time): all of them still show.
    await renderScreen(
      Array.from({ length: 105 }, (_, i) => makeFile(i + 1)),
      false,
    );
    expect(mockBackend.callsTo('GET', '/api/files').map((c) => c.params)).toEqual([
      expect.objectContaining({ page: 1, limit: 100, status: IN_PROCESS }),
      expect.objectContaining({ page: 2, limit: 100, status: IN_PROCESS }),
    ]);
    expect(screen.queryAllByRole('button', { name: /^Show details of/ })).toHaveLength(105);
    expect(screen.getByText('Demo Company 105')).toBeOnTheScreen();
    expect(screen.queryByText(/records/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });

  it('has no search box or Firm / Bank filters', async () => {
    await renderScreen();
    expect(screen.queryByLabelText('Search files')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Firm' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bank' })).toBeNull();
    expect(screen.getByRole('button', { name: 'New File Entry' })).toBeOnTheScreen();
    expect(mockBackend.callsTo('GET', '/api/files')[0]?.params).toMatchObject({
      search: '',
      firm_id: 'All',
      bank_id: 'All',
    });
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
    await press('Bank');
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
    await pick('Bank', 'ICICI Bank');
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
    // The form sits inside the file's own card (in place), stacked, with the journey still there.
    const card = screen.getByLabelText('File 26HL0001, Demo Company 1, Home Loan');
    expect(within(card).getByLabelText('Edit file form')).toBeOnTheScreen();
    expect(within(card).getByLabelText('Company name')).toBeOnTheScreen();
    expect(within(card).getByRole('button', { name: /^Documents/ })).toBeOnTheScreen();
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

/** Journey tabs (icon-only buttons): "<Label> · <State>" or "<Label> (<reason>)". */
const journeyTab = (label: string, index = 0) =>
  screen.getAllByRole('button', { name: new RegExp(`^${label} (·|\\()`) })[index]!;
const tapStage = (label: string, index = 0) => fireEvent.press(journeyTab(label, index));
const node = (title: string, index = 0) =>
  screen.getAllByTestId(`journey-node-${title}`, { includeHiddenElements: true })[index]!;
const badgeColor = (label: string, index = 0) =>
  StyleOf(within(journeyTab(label, index)).getByTestId('journey-badge')).backgroundColor;
const GREEN = '#2f9e57';
const RED = '#d23f38';

/** Completes Documents, Personal Discussion, Valuation and Legal of the first file (unlocks Sanction). */
async function completeLogin() {
  await tapStage('Documents');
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
  for (const t of ['Personal Discussion', 'Legal', 'Valuation']) {
    await tapStage(t);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Completed' }));
  }
  await tapStage('Valuation'); // close the note
}

/** Completes Sanction (in-principle and final amounts) of the first file and closes the note. */
async function completeSanction(final: string) {
  await completeLogin();
  await tapStage('Status');
  await fireEvent.press(screen.getByRole('radio', { name: 'Final Sanction' }));
  await type('Final sanction amount', final);
  await tapStage('Status'); // close the note
}

describe('Journey tracker and Log in note', () => {
  const open = async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    await tapStage('Documents');
  };

  it('shows the web journey: Login, Sanction and Disbursement, with only Login open', async () => {
    await renderScreen([makeFile(1)]);
    for (const t of ['Login', 'Sanction', 'Disbursement']) {
      // The card's own stage pill also says "Login", so more than one match is fine.
      expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    }
    for (const t of ['Documents', 'Personal Discussion', 'Valuation', 'Legal']) {
      expect(journeyTab(t)).toBeEnabled();
      expect(badgeColor(t)).toBe(RED);
    }
    expect(journeyTab('Status')).toBeDisabled();
    expect(journeyTab('Disbursement')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Status (complete Login first)' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Disbursement (complete Sanction first)' }),
    ).toBeOnTheScreen();
    // node colours: Login pending (red), the others disabled (grey)
    expect(StyleOf(node('Login')).borderColor).toBe(RED);
    expect(StyleOf(node('Sanction')).borderColor).toBe('#cbd5e1');
    expect(StyleOf(node('Disbursement')).borderColor).toBe('#cbd5e1');
    // the old Log in / Disbursement buttons are gone
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull();
  });

  it('opens only the tapped section under its heading; one note at a time; tapping again closes', async () => {
    await open();
    expect(screen.getByLabelText('Log in note')).toBeOnTheScreen();
    expect(screen.getByText('Individual Documents')).toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'Legal' })).toBeNull(); // no title strip any more
    expect(journeyTab('Documents').props.accessibilityState).toMatchObject({ selected: true });

    // Opening the second record closes the first one (and its note).
    await openCard('Demo Company 2');
    expect(screen.queryByLabelText('Log in note')).toBeNull();
    await tapStage('Documents');
    expect(screen.getAllByLabelText('Log in note')).toHaveLength(1);
    await tapStage('Documents');
    expect(screen.queryByLabelText('Log in note')).toBeNull();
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
    // A submitted document is shown by its ticked box (green), not by a tag.
    const box = () => screen.getByRole('checkbox', { name: 'Property Title Deed' });
    expect(box()).not.toBeChecked();
    await fireEvent.press(box());
    expect(box()).toBeChecked();
  });

  it('adds a query as you type, with the Document needed switch, and removes it', async () => {
    await open();
    await tapStage('Personal Discussion');
    expect(screen.getByLabelText('Personal Discussion section')).toBeOnTheScreen();
    await press('+ Add query');
    await type('New query', 'Salary slip missing');
    await fireEvent.press(screen.getByRole('radio', { name: 'No' }));
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');

    expect(screen.getByText(/Salary slip missing/)).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'No' })).toBeChecked();
    // a typed query keeps the PD dot red until Completed is ticked
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Completed' }));
    await tapStage('Personal Discussion'); // close
    expect(badgeColor('Personal Discussion')).toBe(GREEN);

    await tapStage('Personal Discussion');
    await press('Remove query 1');
    expect(screen.queryByText(/Salary slip missing/)).toBeNull();
  });

  it('keeps a "Document needed? No" query out of the Documents tab but in its own tab', async () => {
    await open();
    await tapStage('Personal Discussion');
    await press('+ Add query');
    await type('New query', 'Salary slip missing');
    await fireEvent.press(screen.getByRole('radio', { name: 'No' }));
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');
    await press('+ Add query');
    await type('New query', 'ITR copy');
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');

    await tapStage('Documents');
    expect(screen.getByRole('checkbox', { name: 'ITR copy (PD)' })).toBeOnTheScreen();
    expect(screen.queryByRole('checkbox', { name: /Salary slip missing/ })).toBeNull();

    await tapStage('Personal Discussion');
    expect(screen.getByText(/Salary slip missing/)).toBeOnTheScreen();
    expect(screen.getByText(/ITR copy/)).toBeOnTheScreen();
  });

  it('removes a query whose text is cleared', async () => {
    await open();
    await tapStage('Legal');
    await press('+ Add query');
    await type('New query', 'x');
    await type('New query', '');
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');
    expect(screen.queryByRole('button', { name: 'Remove query 1' })).toBeNull();
  });

  it('Sanction is one Status tab: unlocked by Login, with the web status table', async () => {
    await renderScreen([makeFile(1)]);
    await completeLogin();
    expect(StyleOf(node('Login')).backgroundColor).toBe(GREEN);
    expect(journeyTab('Status')).toBeEnabled();
    expect(screen.queryByRole('button', { name: /^In-principle Sanction/ })).toBeNull();

    await tapStage('Status');
    expect(screen.getByRole('header', { name: 'Status' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Sanction section')).toBeOnTheScreen();
    for (const label of [
      'In-Principle Sanction',
      'Final Sanction',
      'Lost - Bank rejected',
      'Lost - Client cancelled',
      'Lost - Dropped',
      'On hold',
    ]) {
      expect(screen.getByRole('radio', { name: label })).not.toBeChecked();
    }
    // No letter button until In-Principle or Final Sanction is chosen, and only on that row.
    expect(screen.queryByRole('button', { name: 'Upload letter' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'In-Principle Sanction' }));
    expect(screen.getAllByRole('button', { name: 'Upload letter' })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('radio', { name: 'Final Sanction' }));
    expect(screen.getAllByRole('button', { name: 'Upload letter' })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('radio', { name: 'On hold' }));
    expect(screen.queryByRole('button', { name: 'Upload letter' })).toBeNull();
  });

  it('picking a status turns the Status dot green but not the Sanction node; Final amount does', async () => {
    await renderScreen([makeFile(1)]);
    await completeLogin();
    expect(badgeColor('Status')).toBe(RED);

    await tapStage('Status');
    await fireEvent.press(screen.getByRole('radio', { name: 'In-Principle Sanction' }));
    expect(screen.getByRole('radio', { name: 'In-Principle Sanction' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Lost - Dropped' }));
    expect(screen.getByRole('radio', { name: 'In-Principle Sanction' })).not.toBeChecked(); // one at a time
    await tapStage('Status'); // close
    expect(badgeColor('Status')).toBe(GREEN);
    expect(StyleOf(node('Sanction')).backgroundColor).not.toBe(GREEN);
    expect(journeyTab('Disbursement')).toBeDisabled();

    await tapStage('Status');
    // The amount box does not exist until Final Sanction is chosen.
    expect(screen.queryByLabelText('Final sanction amount')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Final Sanction' }));
    await type('Final sanction amount', '1000000');
    expect(screen.getByLabelText('Final sanction amount').props.value).toBe('10,00,000');
    await tapStage('Status'); // close
    expect(StyleOf(node('Sanction')).backgroundColor).toBe(GREEN);
    expect(journeyTab('Disbursement')).toBeEnabled();

    // above the cap is ignored
    await tapStage('Status');
    await type('Final sanction amount', '10,00,00,001');
    expect(screen.getByLabelText('Final sanction amount').props.value).toBe('10,00,000');
  });

  it('keeps only the name of a chosen letter, and offers Replace letter', async () => {
    jest.spyOn(upload, 'pickFileName').mockResolvedValueOnce('sanction-letter.pdf');
    await renderScreen([makeFile(1)]);
    await completeLogin();
    await tapStage('Status');
    await fireEvent.press(screen.getByRole('radio', { name: 'In-Principle Sanction' }));
    await press('Upload letter', 0);
    // With a letter on file only the two icon buttons show, in place of the Letter button.
    expect(await screen.findByRole('button', { name: 'View letter' })).toBeOnTheScreen();
    // ...and they stay when the status is unchosen (another status picked).
    await fireEvent.press(screen.getByRole('radio', { name: 'On hold' }));
    expect(screen.getByRole('button', { name: 'View letter' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Delete letter' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'In-Principle Sanction' }));
    expect(screen.getByRole('button', { name: 'Delete letter' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Upload letter' })).toBeNull();
    expect(screen.queryByText('sanction-letter.pdf')).toBeNull();

    // Delete asks first, then brings the Letter button back.
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await press('Delete letter');
    alert.mock.calls[0]![2]!.find((b) => b.text === 'Delete')!.onPress!();
    expect(await screen.findByRole('button', { name: 'Upload letter' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'View letter' })).toBeNull();
    expect(mockBackend.calls.filter((c) => c.method !== 'GET')).toHaveLength(0); // nothing uploaded
  });

  it('takes a reason for a lost or on-hold status and queries for In-Principle', async () => {
    await renderScreen([makeFile(1)]);
    await completeLogin();
    await tapStage('Status');
    // No reason box (and no way to type one) until its status is chosen.
    expect(screen.queryByLabelText('On hold reason')).toBeNull();
    expect(screen.queryByLabelText('Lost - Bank rejected reason')).toBeNull();
    expect(screen.queryByRole('button', { name: '+ Add query' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'On hold' }));
    await type('On hold reason', 'Waiting for client');
    expect(screen.getByLabelText('On hold reason').props.value).toBe('Waiting for client');
    await fireEvent.press(screen.getByRole('radio', { name: 'Lost - Bank rejected' }));
    expect(screen.queryByLabelText('On hold reason')).toBeNull();
    await type('Lost - Bank rejected reason', 'Low score');
    await fireEvent.press(screen.getByRole('radio', { name: 'On hold' }));
    expect(screen.getByLabelText('On hold reason').props.value).toBe('Waiting for client');

    await fireEvent.press(screen.getByRole('radio', { name: 'In-Principle Sanction' }));
    await press('+ Add query');
    await type('New query', 'Need ITR');
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');
    // the query is listed under In-Principle, with "+ Add query" just below it for the next one
    expect(screen.getByText(/Need ITR/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '+ Add query' })).toBeOnTheScreen();
    await press('Remove query 1');
    expect(screen.queryByText(/Need ITR/)).toBeNull();
    await press('+ Add query');
    await type('New query', 'Need ITR');
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');
    // the query is listed under Documents > Query
    await tapStage('Documents');
    expect(screen.getByRole('checkbox', { name: 'Need ITR (Sanction)' })).toBeOnTheScreen();
  });

  it('Documents lists queries from other sections and ticking them updates that stage', async () => {
    await open();
    await tapStage('Valuation');
    await press('+ Add query');
    await type('New query', 'Get valuation report');
    await fireEvent(screen.getByLabelText('New query'), 'submitEditing');

    await tapStage('Documents');
    const box = screen.getByRole('checkbox', { name: 'Get valuation report (Valuation)' });
    await fireEvent.press(box);
    expect(
      screen.getByRole('checkbox', { name: 'Get valuation report (Valuation)' }),
    ).toBeChecked();
    // Last open query ticked -> Valuation's Completed is ticked too
    await tapStage('Valuation');
    expect(screen.getByRole('checkbox', { name: 'Completed' })).toBeChecked();
  });

  it('the Login node turns green only when all four Login sections are complete', async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    expect(StyleOf(node('Login')).borderColor).toBe(RED);
    await completeLogin();
    expect(StyleOf(node('Login')).backgroundColor).toBe(GREEN);
    await openCard('Demo Company 2');
    expect(StyleOf(node('Login')).borderColor).toBe(RED); // file 2 untouched
  });

  it('keeps each file note data separate and sends nothing to the server', async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    const before = mockBackend.calls.length;
    await tapStage('Documents');
    await press('+ Add Co-borrower');
    await openCard('Demo Company 2');
    await tapStage('Documents');
    expect(screen.queryByLabelText('Co-borrower 1 name')).toBeNull(); // file 2 is untouched
    expect(mockBackend.calls.slice(before)).toHaveLength(0);
  });

  it('the yellow close button on the strip closes the note, for both notes', async () => {
    await renderScreen([makeFile(1)]);
    await tapStage('Documents');
    expect(screen.getByLabelText('Log in note')).toBeOnTheScreen();
    await press('Close notepad');
    expect(screen.queryByLabelText('Log in note')).toBeNull();

    await completeSanction('1000');
    await tapStage('Disbursement');
    expect(screen.getByLabelText('Disbursement note')).toBeOnTheScreen();
    await press('Close notepad');
    expect(screen.queryByLabelText('Disbursement note')).toBeNull();
  });

  it('writes the section name as the note heading', async () => {
    await renderScreen([makeFile(1)]);
    await tapStage('Personal Discussion');
    expect(screen.getByRole('header', { name: 'Personal Discussion' })).toBeOnTheScreen();
  });

  it('shows Edit as a small icon-only button', async () => {
    await renderScreen([makeFile(1)]);
    const edit = screen.getByRole('button', { name: 'Edit file 26HL0001' });
    expect(within(edit).queryByText('Edit')).toBeNull();
  });
});

describe('notes are kept on the server (shared with the web)', () => {
  const SERVER_NOTES = {
    documents: {
      people: [{ id: 1, name: '', docs: [true, true, true] }],
      nextId: 2,
      loan: [true, true, true, true],
    },
    'queries:PD': { items: [], completed: true },
    'queries:Legal': { items: [], completed: true },
    'queries:Valuation': { items: [], completed: true },
    'queries:Final': { items: [], completed: false, amount: '5,00,000' },
    disbursement: {
      sanction: 500000,
      locked: true,
      entries: [{ id: 'd1', date: '2026-11-28', amount: 250000 }],
    },
  };

  const mount = async (backend: FakeBackend) => {
    mockBackend = backend;
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });
    const view = await render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={metrics}>
          <FileLoggedInScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    await screen.findByText('Demo Company 1');
    // wait for the notes to arrive before touching anything
    await waitFor(() =>
      expect(backend.callsTo('GET', '/api/file-notes').length).toBeGreaterThan(0),
    );
    await act(async () => {});
    await openAll();
    return view;
  };

  it('shows the state the server holds, the same as the web does', async () => {
    const backend = makeBackend([makeFile(1)]);
    backend.notes['26-HL-0001'] = SERVER_NOTES;
    await mount(backend);

    await waitFor(() => expect(StyleOf(node('Login')).backgroundColor).toBe(GREEN));
    expect(mockBackend.callsTo('GET', '/api/file-notes')[0]?.params).toEqual({
      file_ids: '26-HL-0001',
    });
    // Final amount entered -> Sanction done and Disbursement open; half disbursed -> pending (red)
    expect(StyleOf(node('Sanction')).backgroundColor).toBe(GREEN);
    expect(journeyTab('Disbursement')).toBeEnabled();
    expect(badgeColor('Disbursement')).toBe(RED);
    await tapStage('Disbursement');
    const summary = screen.getByLabelText('Disbursement Summary');
    expect(within(summary).getAllByText('2,50,000')).toHaveLength(2); // disbursed and pending
  });

  it('saves only what changed, a moment after the change', async () => {
    const backend = makeBackend([makeFile(1)]);
    await mount(backend);
    expect(backend.callsTo('PUT', '/api/file-notes')).toHaveLength(0); // untouched: nothing saved

    await tapStage('Legal');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Completed' }));
    await waitFor(() => expect(backend.notes['26-HL-0001']?.['queries:Legal']).toBeDefined(), {
      timeout: 3000,
    });
    expect(backend.notes['26-HL-0001']?.['queries:Legal']).toMatchObject({ completed: true });
    // only what changed was sent
    expect(backend.callsTo('PUT', '/api/file-notes').map((c) => c.path)).toEqual([
      '/api/file-notes/26-HL-0001/queries%3ALegal',
    ]);
  });

  it('retries a save that failed at the next change', async () => {
    const backend = makeBackend([makeFile(1)]);
    await mount(backend);
    backend.failNext.set('PUT /api/file-notes/26-HL-0001/queries%3ALegal', {
      status: 500,
      body: { error: 'boom' },
    });
    await tapStage('Legal');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Completed' }));
    await waitFor(() => expect(backend.callsTo('PUT', '/api/file-notes')).toHaveLength(1), {
      timeout: 3000,
    });
    expect(backend.notes['26-HL-0001']).toBeUndefined(); // the failed save stored nothing

    await press('+ Add query');
    await type('New query', 'Salary slip');
    await waitFor(() => expect(backend.notes['26-HL-0001']?.['queries:Legal']).toBeDefined(), {
      timeout: 3000,
    });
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
    await press('New File Entry');
    await press('Firm');
    expect(screen.getByRole('radio', { name: 'Vinayak Associates' })).toBeOnTheScreen();
    await press('Close'); // the backdrop behind the menu
    expect(screen.queryByRole('radio', { name: 'Vinayak Associates' })).toBeNull();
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
    await tapStage('Documents');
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
  const disbBadge = () => badgeColor('Disbursement');

  it('is unavailable until Sanction is complete, then red while an amount is left', async () => {
    await renderScreen([makeFile(1)]);
    expect(journeyTab('Disbursement')).toBeDisabled();
    await completeSanction('50000');
    expect(journeyTab('Disbursement')).toBeEnabled();
    expect(disbBadge()).toBe(RED);
    expect(StyleOf(node('Sanction')).backgroundColor).toBe(GREEN);
  });

  it('shows the summary, the chart and the Date / Amount records with no Invoice column', async () => {
    await renderScreen([makeFile(1)]);
    await completeSanction('50000');
    await tapStage('Disbursement');
    const summary = screen.getByLabelText('Disbursement Summary');
    expect(within(summary).getByText('Total Sanctioned -')).toBeOnTheScreen();
    expect(within(summary).getByText('Total Disbursed -')).toBeOnTheScreen();
    expect(within(summary).getByText('Pending -')).toBeOnTheScreen();
    expect(within(summary).getAllByText('50,000')).toHaveLength(2); // sanctioned and pending
    expect(within(summary).getByText('0')).toBeOnTheScreen(); // disbursed
    expect(screen.getByLabelText('Not Disbursed')).toBeOnTheScreen();

    const records = screen.getByLabelText('Disbursement records');
    expect(within(records).getByText('Date')).toBeOnTheScreen();
    expect(within(records).getByText('Amount')).toBeOnTheScreen();
    expect(within(records).queryByText(/Invoice/)).toBeNull();
    expect(within(records).getByText('Total')).toBeOnTheScreen();
    expect(within(records).getByRole('button', { name: 'Add Amount' })).toBeOnTheScreen();
  });

  it('records entries (saved on Enter), refuses more than is left, and turns green when fully disbursed', async () => {
    await renderScreen([makeFile(1)]);
    await completeSanction('50000');
    await tapStage('Disbursement');

    await press('Add Amount');
    await type('Amount', '20000');
    expect(screen.getByLabelText('Amount').props.value).toBe('20,000');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');
    // saved: summary shows disbursed 20,000 and pending 30,000; the chart is partial
    const summary = screen.getByLabelText('Disbursement Summary');
    expect(within(summary).getByText('30,000')).toBeOnTheScreen();
    expect(within(summary).getByText('20,000')).toBeOnTheScreen();
    expect(screen.getByLabelText('Partially Disbursed')).toBeOnTheScreen();
    expect(badgeColor('Disbursement')).toBe(RED);

    // a keystroke past what is left is refused with the web's message and not accepted
    await press('Add Amount');
    await type('Amount', '40000');
    expect(await screen.findByText('Only 30,000 is left')).toBeOnTheScreen();
    expect(screen.getByLabelText('Amount').props.value).toBe('');

    await type('Amount', '30000');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');
    expect(screen.queryByRole('button', { name: 'Add Amount' })).toBeNull(); // nothing left to add
    expect(screen.getByLabelText('Fully Disbursed')).toBeOnTheScreen();
    await tapStage('Disbursement'); // close
    expect(badgeColor('Disbursement')).toBe(GREEN);
    expect(StyleOf(node('Disbursement')).backgroundColor).toBe(GREEN);
  });

  it('an entry is not saved until Enter, and an empty amount saves nothing', async () => {
    await renderScreen([makeFile(1)]);
    await completeSanction('1000');
    await tapStage('Disbursement');
    await press('Add Amount');
    await type('Amount', '400');
    expect(
      within(screen.getByLabelText('Disbursement Summary')).getAllByText('1,000'),
    ).toHaveLength(2); // sanctioned and pending: nothing saved yet
    expect(screen.queryByRole('button', { name: /Edit entry/ })).toBeNull();

    await type('Amount', '');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');
    expect(screen.queryByRole('button', { name: /Edit entry/ })).toBeNull();
  });

  it('locks the final sanction amount once a disbursement is recorded', async () => {
    await renderScreen([makeFile(1)]);
    await completeSanction('1000');
    await tapStage('Disbursement');
    await press('Add Amount');
    await type('Amount', '500');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');

    await tapStage('Status');
    expect(screen.getByLabelText('Final sanction amount').props.editable).toBe(false);
  });

  it('edits and deletes an entry', async () => {
    await renderScreen([makeFile(1)]);
    await completeSanction('1000');
    await tapStage('Disbursement');
    await press('Add Amount');
    await type('Amount', '400');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');

    await press(/Edit entry .* 400/);
    await type('Amount', '700');
    await fireEvent(screen.getByLabelText('Amount'), 'submitEditing');
    expect(
      within(screen.getByLabelText('Disbursement Summary')).getByText('300'),
    ).toBeOnTheScreen(); // pending

    await press(/Edit entry .* 700/);
    await press('Delete entry');
    expect(screen.queryByRole('button', { name: /Edit entry/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add Amount' })).toBeOnTheScreen();
  });

  it('shows one note at a time', async () => {
    await renderScreen([makeFile(1), makeFile(2)]);
    await completeSanction('1000');
    await tapStage('Disbursement');
    expect(screen.getAllByLabelText('Disbursement note')).toHaveLength(1);
    await tapStage('Documents');
    expect(screen.queryByLabelText('Disbursement note')).toBeNull();
    expect(screen.getByLabelText('Log in note')).toBeOnTheScreen();
  });
});

describe('folder tabs (In-Process / Completed / Lost)', () => {
  const mixed = () => [
    makeFile(1, { company_name: 'Working Co', status: 'Sanction' }),
    makeFile(2, { company_name: 'Done Co', status: 'Disburse' }),
    makeFile(3, { company_name: 'Bank No Co', status: 'Rejected from Bank' }),
    makeFile(4, { company_name: 'Client No Co', status: 'Cancelled' }),
    makeFile(5, { company_name: 'Held Co', status: 'Hold' }),
    makeFile(6, { company_name: 'Firm No Co', status: 'Qualification Issue (Rejected by Firm)' }),
  ];
  const tab = (name: string) => screen.getByRole('tab', { name });

  it('shows the welcome header and the three tabs, In-Process first', async () => {
    await renderMixedAndOpen('In-Process');
    expect(await screen.findByText('Working Co')).toBeOnTheScreen();
    expect(screen.getByText('Welcome Sanket,')).toBeOnTheScreen();
    expect(tab('In-Process')).toBeSelected();
    expect(screen.getByText('In-Process leads')).toBeOnTheScreen();
    expect(screen.queryByText('Done Co')).toBeNull();
    expect(screen.queryByText('Bank No Co')).toBeNull();
  });

  it('Completed asks the server for disbursed statuses and shows them', async () => {
    await renderMixedAndOpen('Completed');
    expect(await screen.findByText('Done Co')).toBeOnTheScreen();
    expect(screen.getByText('Completed leads')).toBeOnTheScreen();
    expect(screen.queryByText('Working Co')).toBeNull();
    expect(mockBackend.callsTo('GET', '/api/files').at(-1)?.params).toMatchObject({
      status: 'Disburse,Disbursement,Approved',
    });
  });

  it('Lost shows the four lost statuses and the chips narrow it', async () => {
    await renderMixedAndOpen('Lost');
    for (const n of ['Bank No Co', 'Client No Co', 'Held Co', 'Firm No Co'])
      expect(await screen.findByText(n)).toBeOnTheScreen();
    expect(screen.queryByText('Working Co')).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'Bank Rejected' }));
    await waitFor(() => expect(screen.queryByText('Client No Co')).toBeNull());
    expect(screen.getByText('Bank No Co')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('radio', { name: 'Dropped' }));
    expect(await screen.findByText('Held Co')).toBeOnTheScreen();
    expect(screen.getByText('Firm No Co')).toBeOnTheScreen();
    expect(screen.queryByText('Bank No Co')).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'Client Cancelled' }));
    expect(await screen.findByText('Client No Co')).toBeOnTheScreen();
    expect(screen.queryByText('Held Co')).toBeNull();
  });

  it('chips exist only on the Lost tab, and leaving Lost resets them', async () => {
    await renderMixedAndOpen('Lost');
    await fireEvent.press(screen.getByRole('radio', { name: 'Dropped' }));
    await fireEvent.press(tab('In-Process'));
    expect(screen.queryByRole('radio', { name: 'Dropped' })).toBeNull();
    await fireEvent.press(tab('Lost'));
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
  });

  it('shows the status pill, product tile and the journey; Edit stays', async () => {
    await renderMixedAndOpen('In-Process');
    await fireEvent.press(screen.getByRole('button', { name: 'Show details of Working Co' }));
    const card = screen.getByLabelText('File 26HL0001, Working Co, Home Loan');
    expect(within(card).getAllByText('Sanction')).toHaveLength(2); // status pill + journey title
    expect(within(card).getByText('HL', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(within(card).getByRole('button', { name: /^Edit file/ })).toBeOnTheScreen();
    expect(within(card).getByText('Login')).toBeOnTheScreen();
    expect(within(card).getByRole('button', { name: /^Documents/ })).toBeOnTheScreen();
  });

  it('never shows a phone number', async () => {
    await renderMixedAndOpen('In-Process');
    expect(screen.queryByText(/\d{10}/)).toBeNull();
  });

  async function renderMixedAndOpen(name: string) {
    mockBackend = makeBackend(mixed());
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    await render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={metrics}>
          <FileLoggedInScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    await screen.findByText('Working Co');
    if (name !== 'In-Process') await fireEvent.press(tab(name));
  }
});
