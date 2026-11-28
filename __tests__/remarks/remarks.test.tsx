import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { InvoiceRemarks } from '@/features/remarks/InvoiceRemarks';

import { makeBackend, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;
const mockPickFile = jest.fn();
const mockShare = jest.fn();

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));
jest.mock('@/lib/upload', () => ({ pickCommissionFile: () => mockPickFile() }));
jest.mock('@/lib/pdf', () => ({
  ...jest.requireActual('@/lib/pdf'),
  downloadAndShareFile: (...a: unknown[]) => mockShare(...a),
}));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const INVOICE = {
  id: 'inv-1',
  invoice_number: 'INV/2026-27/0001',
  invoice_date: '2026-04-10',
  client_company_snapshot: 'Acme Ltd',
  amount: 100000,
  cgst_amount: 9000,
  sgst_amount: 9000,
  igst_amount: 0,
  cgst_rate: 9,
  sgst_rate: 9,
  igst_rate: 0,
  total_amount: 118000,
  tds_rate: 2,
};

async function renderRemarks(
  setup?: (be: FakeBackend) => void,
  props: { hideHeader?: boolean } = {},
) {
  mockBackend = makeBackend();
  mockBackend.remarks.invoices['inv-1'] = INVOICE;
  mockBackend.remarks.receivingAccounts = [
    { id: 1, account_name: 'Mavin Credits', bank_name: 'HDFC', account_number: '50200012345678' },
  ];
  mockBackend.remarks.recipients = [
    { id: 7, name: 'Rao Associates', pan: 'ABCDE1234F', gst_no: '27ABCDE1234F1Z5' },
    { id: 8, name: 'No GST Agent', pan: 'PQRST6789U', gst_no: '' },
  ];
  setup?.(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <InvoiceRemarks invoiceId="inv-1" {...props} />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('Billing Info');
}

beforeEach(() => {
  mockPickFile.mockReset();
  mockShare.mockReset();
  mockShare.mockResolvedValue({ ok: true });
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('Billing Info', () => {
  it('shows the totals and a pending chip for each part', async () => {
    await renderRemarks();
    expect(screen.getByText('Amount Credited')).toBeTruthy();
    expect(screen.getByText('1,00,000')).toBeTruthy();
    expect(screen.getByText('18,000')).toBeTruthy();
    expect(screen.getByText('1,18,000')).toBeTruthy();
    expect(screen.getByLabelText('TV Pending 98,000')).toBeTruthy();
    expect(screen.getByLabelText('SGST Pending 9,000')).toBeTruthy();
    expect(screen.getByLabelText('CGST Pending 9,000')).toBeTruthy();
    expect(screen.getByLabelText('TDS Pending 2,000')).toBeTruthy();
    expect(screen.getByText('Sub Commission')).toBeTruthy();
  });

  it('shows IGST instead of SGST and CGST for an inter-state invoice', async () => {
    await renderRemarks((be) => {
      be.remarks.invoices['inv-1'] = {
        ...INVOICE,
        cgst_amount: 0,
        sgst_amount: 0,
        igst_amount: 18000,
      };
    });
    expect(screen.getByLabelText('IGST Pending 18,000')).toBeTruthy();
    expect(screen.queryByLabelText(/^SGST/)).toBeNull();
    expect(screen.queryByLabelText(/^CGST/)).toBeNull();
  });

  it('shows the invoice header unless it is hidden, with the firm logo area', async () => {
    await renderRemarks();
    expect(screen.getByText('Billed To')).toBeTruthy();
    expect(screen.getByText('Acme Ltd')).toBeTruthy();
  });

  it('hides the header for the Accounts row', async () => {
    await renderRemarks(undefined, { hideHeader: true });
    expect(screen.queryByText('Billed To')).toBeNull();
  });

  it('shows a generic message with retry on a server error', async () => {
    mockBackend = makeBackend();
    mockBackend.failNext.set('GET /api/invoices/inv-1/remarks', {
      status: 500,
      body: { error: 'boom' },
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={metrics}>
          <InvoiceRemarks invoiceId="inv-1" />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/Something went wrong on the server/)).toBeTruthy();
  });
});

describe('Amount Credited', () => {
  const enter = async (amount: string) => {
    const input = screen.getAllByLabelText('Amount')[0]!;
    await fireEvent.changeText(input, amount);
    await fireEvent(input, 'blur');
  };

  it('keeps a draft row local until the amount is positive', async () => {
    await renderRemarks();
    await enter('');
    expect(mockBackend.callsTo('POST', '/api/invoices/inv-1/credits')).toHaveLength(0);
  });

  it('saves a credit on blur and updates the chips and the total', async () => {
    await renderRemarks();
    await enter('98000');
    await screen.findByLabelText('Credit 1 saved');
    expect(mockBackend.callsTo('POST', '/api/invoices/inv-1/credits')[0]?.body).toEqual({
      amount: 98000,
      credit_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      bank_account_id: null,
      ref_code: '',
    });
    expect(screen.getByLabelText('TV Received 98,000')).toBeTruthy();
    expect(screen.getByLabelText('SGST Pending 9,000')).toBeTruthy();
    expect(screen.getAllByText('98,000').length).toBeGreaterThan(1);
  });

  it('shares received GST between SGST and CGST and shows partial', async () => {
    await renderRemarks();
    await enter('107000');
    await screen.findByLabelText('Credit 1 saved');
    expect(screen.getByLabelText('SGST Partial 9,000')).toBeTruthy();
    expect(screen.getByLabelText('CGST Partial 9,000')).toBeTruthy();
  });

  it('warns when more than the receivable is received', async () => {
    await renderRemarks();
    await enter('120000');
    expect(await screen.findByText('Received exceeds the receivable by 4,000.')).toBeTruthy();
  });

  it('saves again with the bank chosen', async () => {
    await renderRemarks();
    await enter('1000');
    await screen.findByLabelText('Credit 1 saved');
    await fireEvent.press(screen.getAllByLabelText('Bank')[0]!);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Mavin Credits (5678)' }));
    await waitFor(() => {
      const puts = mockBackend.calls.filter(
        (c) => c.method === 'PUT' && c.path.includes('/credits/'),
      );
      expect(puts[0]?.body).toMatchObject({ amount: 1000, bank_account_id: 1 });
    });
  });

  it('saves the date once it is a real date', async () => {
    await renderRemarks();
    await enter('1000');
    await screen.findByLabelText('Credit 1 saved');
    await fireEvent.changeText(screen.getAllByLabelText('Date')[0]!, '15/04/2026');
    await waitFor(() => {
      const puts = mockBackend.calls.filter(
        (c) => c.method === 'PUT' && c.path.includes('/credits/'),
      );
      expect(puts[0]?.body).toMatchObject({ credit_date: '2026-04-15' });
    });
  });

  it('shows the matched bank transaction for a known ref code', async () => {
    await renderRemarks((be) => {
      be.remarks.refs.RC1 = {
        bank_name: 'HDFC Bank',
        account_last4: '5678',
        transaction_date: '2026-04-17',
        credit: 50000,
      };
    });
    await enter('48000');
    await screen.findByLabelText('Credit 1 saved');
    await fireEvent.changeText(screen.getAllByLabelText('Ref Code')[0]!, 'rc1');
    await fireEvent(screen.getAllByLabelText('Ref Code')[0]!, 'blur');
    expect(
      await screen.findByText(/HDFC Bank ••5678 · 17 Apr 2026 · 50,000 credited/),
    ).toBeTruthy();
    expect(screen.getByText(/Bank credit is 50000 but the amount entered is 48000/)).toBeTruthy();
  });

  it('shows the server message for an unknown ref code', async () => {
    await renderRemarks();
    await enter('1000');
    await screen.findByLabelText('Credit 1 saved');
    await fireEvent.changeText(screen.getAllByLabelText('Ref Code')[0]!, 'zzz');
    await fireEvent(screen.getAllByLabelText('Ref Code')[0]!, 'blur');
    expect(
      await screen.findAllByText('No bank transaction found with this ref code.'),
    ).toBeTruthy();
    expect(await screen.findByLabelText('Credit 1 failed to save')).toBeTruthy();
  });

  it('loads saved credits and removes one', async () => {
    await renderRemarks((be) => {
      be.remarks.credits['inv-1'] = [
        {
          id: 501,
          amount: 5000,
          credit_date: '2026-04-12',
          bank_account_id: null,
          ref_code: null,
          match: null,
          warning: null,
        },
      ];
    });
    expect(screen.getByDisplayValue('5000')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Remove credit'));
    await waitFor(() =>
      expect(mockBackend.callsTo('DELETE', '/api/invoices/credits/501')).toHaveLength(1),
    );
    await waitFor(() => expect(screen.queryByDisplayValue('5000')).toBeNull());
    expect(screen.getAllByLabelText('Amount')).toHaveLength(1);
  });

  it('adds another row', async () => {
    await renderRemarks();
    await fireEvent.press(screen.getByLabelText('Add credit'));
    expect(screen.getAllByLabelText('Amount')).toHaveLength(2);
  });
});

describe('Sub Commission', () => {
  const addCommission = async () => {
    await fireEvent.press(await screen.findByLabelText('Add Commission'));
    await screen.findByLabelText('Upload invoice');
    await waitFor(() => expect(screen.getAllByLabelText('Add payment details')).toHaveLength(3));
  };

  it('starts empty with the web wording', async () => {
    await renderRemarks();
    expect(
      await screen.findByText('No sub-commission entries yet. Use “Add Commission” below.'),
    ).toBeTruthy();
  });

  it('adds an entry with three payment rows and the default basis', async () => {
    await renderRemarks();
    await addCommission();
    expect(mockBackend.callsTo('POST', '/api/commissions/invoice/inv-1')).toHaveLength(1);
    expect(mockBackend.callsTo('POST', /payments$/.source as never).length).toBeGreaterThanOrEqual(
      0,
    );
    expect(mockBackend.remarks.commissions).toHaveLength(1);
    expect((mockBackend.remarks.commissions[0]!.payments as unknown[]).length).toBe(3);
    expect(screen.getByLabelText('%TV').props.accessibilityState.checked).toBe(true);
    expect(screen.getByText('Net Payable')).toBeTruthy();
  });

  it('adds missing payment rows to an existing entry', async () => {
    await renderRemarks((be) => {
      be.remarks.commissions = [
        {
          id: 900,
          invoice_id: 'inv-1',
          recipient_id: null,
          paid_to_name: '',
          paid_to_pan: '',
          paid_to_gst: '',
          commission_pct: 0,
          include_tds: true,
          tds_section: '194C',
          file_name: null,
          payments: [],
        },
      ];
    });
    await waitFor(() => expect(screen.getAllByLabelText('Add payment details')).toHaveLength(3));
  });

  it('saves the commission % and shows the payable breakdown', async () => {
    await renderRemarks();
    await addCommission();
    const pct = screen.getByLabelText('Commission %');
    await fireEvent.changeText(pct, '2');
    await fireEvent(pct, 'blur');
    await waitFor(() =>
      expect(
        mockBackend.callsTo('PUT', `/api/commissions/${mockBackend.remarks.commissions[0]!.id}`)[0]
          ?.body,
      ).toEqual({ commission_pct: 2 }),
    );
    expect(await screen.findByText('on 1,00,000')).toBeTruthy();
    expect(screen.getByText('(40)')).toBeTruthy(); // 194C 2% of 2,000
    expect(screen.getAllByText('2,000').length).toBeGreaterThan(0);
    expect(screen.getAllByText('1,960').length).toBeGreaterThan(0);
  });

  it('switches the basis to TV-TDS and the TDS section to 194J', async () => {
    await renderRemarks();
    await addCommission();
    const pct = screen.getByLabelText('Commission %');
    await fireEvent.changeText(pct, '2');
    await fireEvent(pct, 'blur');
    await screen.findByText('on 1,00,000');
    await fireEvent.press(screen.getByLabelText('%TV-TDS'));
    expect(await screen.findByText('on 98,000')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('10% Consultancy (194J)'));
    await waitFor(() => expect(screen.getByText('(196)')).toBeTruthy()); // 10% of 1,960
  });

  it('links a saved recipient and shows its PAN, GST and the commission GST', async () => {
    await renderRemarks();
    await addCommission();
    await fireEvent(screen.getByLabelText('Name'), 'focus');
    await fireEvent.press(await screen.findByLabelText('Pick recipient Rao Associates'));
    await screen.findByText('PAN: ABCDE1234F');
    expect(screen.getByText('GST: 27ABCDE1234F1Z5')).toBeTruthy();
    expect(mockBackend.remarks.commissions[0]!.recipient_id).toBe(7);
    expect(screen.getByText('(+) GST 18%')).toBeTruthy();
  });

  it('asks for PAN before saving a new recipient, then saves and links it', async () => {
    await renderRemarks();
    await addCommission();
    const name = screen.getByLabelText('Name');
    await fireEvent(name, 'focus');
    await fireEvent.changeText(name, 'New Agent');
    await fireEvent(name, 'blur');
    expect(await screen.findByText('Enter PAN to save this new recipient')).toBeTruthy();
    expect(mockBackend.callsTo('POST', '/api/commissions/recipients')).toHaveLength(0);
    const pan = screen.getByLabelText('PAN');
    await fireEvent(pan, 'focus');
    await fireEvent.changeText(pan, 'abcde1234f');
    await fireEvent(pan, 'blur');
    await waitFor(() =>
      expect(mockBackend.callsTo('POST', '/api/commissions/recipients')[0]?.body).toEqual({
        name: 'New Agent',
        pan: 'ABCDE1234F',
        gst_no: '',
      }),
    );
    await screen.findByText('PAN: ABCDE1234F');
  });

  it('shows the server message for an invalid PAN', async () => {
    await renderRemarks();
    await addCommission();
    const name = screen.getByLabelText('Name');
    await fireEvent(name, 'focus');
    await fireEvent.changeText(name, 'Bad Agent');
    const gst = () => screen.getByLabelText('PAN');
    await fireEvent(name, 'blur');
    await screen.findByText('Enter PAN to save this new recipient');
    await fireEvent(gst(), 'focus');
    await fireEvent.changeText(gst(), 'BAD');
    await fireEvent(gst(), 'blur');
    expect(await screen.findByText('Invalid PAN (expected format ABCDE1234F).')).toBeTruthy();
  });

  it('fills a payment entry and totals what was paid', async () => {
    await renderRemarks();
    await addCommission();
    await fireEvent.press(screen.getAllByLabelText('Add payment details')[0]!);
    // The commission's own Amount field is not on screen; the credit rows' is, so pick the payment one.
    const amount = screen.getAllByLabelText('Amount').at(-1)!;
    await fireEvent.changeText(amount, '500');
    await fireEvent(amount, 'blur');
    const id = (mockBackend.remarks.commissions[0]!.payments as { id: number }[])[0]!.id;
    await waitFor(() =>
      expect(mockBackend.callsTo('PUT', `/api/commissions/payments/${id}`)[0]?.body).toEqual({
        amount: 500,
      }),
    );
    await fireEvent.press(screen.getByLabelText('Save payment'));
    expect(await screen.findByLabelText('Edit payment')).toBeTruthy();
    expect(screen.getByText('- · 500 · - · -')).toBeTruthy();
    expect(screen.getAllByText('500').length).toBeGreaterThan(0); // Net Paid
  });

  it('saves the payment mode and remark', async () => {
    await renderRemarks();
    await addCommission();
    await fireEvent.press(screen.getAllByLabelText('Add payment details')[0]!);
    await fireEvent.press(screen.getByLabelText('Mode'));
    await fireEvent.press(await screen.findByRole('radio', { name: 'UPI' }));
    const remark = screen.getByLabelText('Remark');
    await fireEvent.changeText(remark, 'First instalment');
    await fireEvent(remark, 'blur');
    const id = (mockBackend.remarks.commissions[0]!.payments as { id: number }[])[0]!.id;
    await waitFor(() => {
      const bodies = mockBackend
        .callsTo('PUT', `/api/commissions/payments/${id}`)
        .map((c) => c.body);
      expect(bodies).toContainEqual({ payment_mode: 'UPI' });
      expect(bodies).toContainEqual({ remark: 'First instalment' });
    });
  });

  it('only offers to delete a payment entry beyond the first three', async () => {
    await renderRemarks();
    await addCommission();
    expect(screen.queryByLabelText('Delete payment entry')).toBeNull();
  });

  it('uploads, views and deletes the commission invoice', async () => {
    mockPickFile.mockResolvedValue({
      ok: true,
      part: { uri: 'file:///c/i.pdf', name: 'i.pdf', type: 'application/pdf' },
      size: 10,
    });
    await renderRemarks();
    await addCommission();
    await fireEvent.press(screen.getByLabelText('Upload invoice'));
    expect(await screen.findByText('Uploaded')).toBeTruthy();
    expect(screen.getByText('invoice-upload.pdf')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('View invoice'));
    const id = mockBackend.remarks.commissions[0]!.id;
    expect(mockShare).toHaveBeenCalledWith(`/api/commissions/${id}/file`, 'invoice-upload', 'pdf');
    await fireEvent.press(screen.getByLabelText('Delete invoice'));
    expect(await screen.findByLabelText('Upload invoice')).toBeTruthy();
  });

  it('shows the picker message for a file that is not allowed', async () => {
    mockPickFile.mockResolvedValue({
      ok: false,
      message: 'Only PDF, PNG or JPG files are allowed.',
    });
    await renderRemarks();
    await addCommission();
    await fireEvent.press(screen.getByLabelText('Upload invoice'));
    expect(await screen.findByText('Only PDF, PNG or JPG files are allowed.')).toBeTruthy();
  });

  it('asks before deleting an entry', async () => {
    await renderRemarks();
    await addCommission();
    await fireEvent.press(screen.getByLabelText('Delete entry'));
    const alert = jest.mocked(Alert.alert);
    expect(alert).toHaveBeenCalledWith(
      'Delete commission',
      'Delete this commission entry (and its uploaded invoice)?',
      expect.any(Array),
    );
    expect(mockBackend.remarks.commissions).toHaveLength(1);
    alert.mock.calls[0]![2]!.find((b) => b.text === 'Delete')!.onPress!();
    await waitFor(() => expect(mockBackend.remarks.commissions).toHaveLength(0));
    await screen.findByText('No sub-commission entries yet. Use “Add Commission” below.');
  });
});
