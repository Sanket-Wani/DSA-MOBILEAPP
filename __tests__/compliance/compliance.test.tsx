import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ComplianceScreen } from '@/features/compliance/ComplianceScreen';
import {
  COMPLIANCE_CATEGORIES,
  COMPLIANCE_DOC_TYPES,
  currentFy,
  fyLabel,
  fyMonths,
  fyToAy,
  ayToFy,
  isValidFy,
  periodLabel,
  validateSlot,
  buildStoragePath,
} from '@/features/compliance/config';
import {
  DELETE_CONFIRM,
  FOOTNOTE,
  fyOptions,
  groupBySlot,
  itrFyList,
  slotKey,
} from '@/features/compliance/slots';

import { makeBackend, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;
const mockPick = jest.fn();
const mockPdf = jest.fn();

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));
jest.mock('@/lib/upload', () => ({ pickPdf: () => mockPick() }));
jest.mock('@/lib/pdf', () => ({ downloadAndSharePdf: (...a: unknown[]) => mockPdf(...a) }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const FY = currentFy();

function doc(id: number, over: Record<string, unknown> = {}) {
  return {
    id,
    firm_id: 1,
    fy: FY,
    category: 'TDS',
    document_type: 'tds_return',
    period: fyMonths(FY)[0]!.period,
    seq: 1,
    original_filename: `file${id}.pdf`,
    size_bytes: 10,
    uploaded_by_name: 'Admin',
    uploaded_at: '2026-11-01T00:00:00.000Z',
    verified: false,
    verified_by_name: null,
    verified_at: null,
    ...over,
  };
}

async function renderScreen(setup?: (be: FakeBackend) => void) {
  mockBackend = makeBackend();
  setup?.(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ComplianceScreen />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('Compliance');
  await waitFor(() =>
    expect(screen.getAllByLabelText('Upload document').length).toBeGreaterThan(0),
  );
}

beforeEach(() => {
  mockPick.mockReset();
  mockPdf.mockReset();
  mockPdf.mockResolvedValue({ ok: true });
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('compliance config (copied from the web)', () => {
  it('has the web categories and slots', () => {
    expect(COMPLIANCE_CATEGORIES.map((c) => c.label)).toEqual(['TDS', 'GST', 'ITR']);
    expect(COMPLIANCE_DOC_TYPES.TDS.map((d) => d.key)).toEqual([
      'tds_return',
      'tds_challan',
      'tds_working',
    ]);
    expect(
      COMPLIANCE_DOC_TYPES.GST.filter((d) => d.scope === 'annual').map((d) => d.short),
    ).toEqual(['GSTR-9', 'GSTR-9C']);
    expect(COMPLIANCE_DOC_TYPES.INCOME_TAX.at(-1)).toMatchObject({
      key: 'tax_challan',
      multiple: true,
    });
  });

  it('computes financial-year helpers like the web', () => {
    expect(currentFy(new Date(2026, 10, 27))).toBe('2026-27');
    expect(currentFy(new Date(2027, 1, 1))).toBe('2026-27');
    expect(isValidFy('2026-27')).toBe(true);
    expect(isValidFy('2026-28')).toBe(false);
    expect(fyLabel('2026-27')).toBe('FY 2026–27');
    expect(fyToAy('2025-26')).toBe('2026-27');
    expect(ayToFy('2026-27')).toBe('2025-26');
    expect(periodLabel('2026-05')).toBe('2026 May');
    const months = fyMonths('2026-27');
    expect(months[0]?.period).toBe('2026-04');
    expect(months[11]?.period).toBe('2027-03');
  });

  it('validates slots and builds storage paths', () => {
    expect(validateSlot('2026-27', 'TDS', 'tds_return', '2026-04')).toBeNull();
    expect(validateSlot('2026-27', 'TDS', 'tds_return', '2025-04')).toMatch(/outside/);
    expect(validateSlot('2026-27', 'GST', 'gstr9', 'annual')).toBeNull();
    expect(validateSlot('2026-27', 'GST', 'gstr9', '2026-04')).toMatch(/annually/);
    expect(validateSlot('bad', 'GST', 'gstr9', 'annual')).toMatch(/financial year/);
    expect(validateSlot('2026-27', 'GST', 'nope', 'annual')).toMatch(/Unknown/);
    expect(buildStoragePath(1, '2026-27', 'INCOME_TAX', 'itr_v', 'annual', 2)).toBe(
      '1/2026-27/income_tax/itr_v_annual_2.pdf',
    );
  });

  it('lists the financial years like the web', () => {
    const d = new Date(2026, 10, 27);
    expect(fyOptions(d)).toEqual(['2025-26', '2026-27', '2027-28']);
    expect(itrFyList(d)).toHaveLength(8);
    expect(itrFyList(d)[0]).toBe('2027-28');
    expect(itrFyList(d)[7]).toBe('2020-21');
  });

  it('groups documents by slot in sequence order', () => {
    const a = doc(1, {
      seq: 2,
      category: 'INCOME_TAX',
      document_type: 'tax_challan',
      period: 'annual',
    });
    const b = doc(2, {
      seq: 1,
      category: 'INCOME_TAX',
      document_type: 'tax_challan',
      period: 'annual',
    });
    const g = groupBySlot([a, b] as never);
    expect(g.get(slotKey('INCOME_TAX', 'tax_challan', 'annual', FY))?.map((d) => d.id)).toEqual([
      2, 1,
    ]);
  });
});

describe('ComplianceScreen', () => {
  it('shows the web header, months and the footnote', async () => {
    await renderScreen();
    expect(screen.getByText(/Repository of TDS, GST and ITR filings/)).toBeTruthy();
    expect(screen.getByText('TDS returns')).toBeTruthy();
    expect(screen.getByText('2026 Apr')).toBeTruthy();
    expect(screen.getByText(FOOTNOTE)).toBeTruthy();
    expect(screen.getAllByLabelText('Upload document')).toHaveLength(36);
  });

  it('asks the server for the chosen firm and financial year', async () => {
    await renderScreen();
    const calls = mockBackend.callsTo('GET', '/api/compliance/documents');
    expect(calls[0]?.params).toEqual({ firm_id: 1, fy: FY });
  });

  it('shows uploaded documents with their status and no upload box for that slot', async () => {
    await renderScreen((be) => {
      be.compliance.push(doc(7), doc(8, { document_type: 'tds_challan', verified: true }));
    });
    await screen.findAllByText('Uploaded');
    expect(screen.getByText('Verified')).toBeTruthy();
    expect(screen.getAllByLabelText('Upload document')).toHaveLength(34);
  });

  it('uploads a PDF to the slot with the web form fields', async () => {
    mockPick.mockResolvedValue({
      ok: true,
      part: { uri: 'file:///c/a.pdf', name: 'a.pdf', type: 'application/pdf' },
    });
    await renderScreen();
    await fireEvent.press(screen.getAllByLabelText('Upload document')[0]!);
    await screen.findByText('Document uploaded.');
    expect(mockBackend.compliance).toHaveLength(1);
    expect(mockBackend.compliance[0]).toMatchObject({
      firm_id: 1,
      fy: FY,
      category: 'TDS',
      document_type: 'tds_return',
      period: fyMonths(FY)[0]!.period,
      original_filename: 'upload.pdf',
    });
    await waitFor(() => expect(screen.getAllByLabelText('Upload document')).toHaveLength(35));
  });

  it('shows the picker message and does not call the server for a bad file', async () => {
    mockPick.mockResolvedValue({ ok: false, message: 'Only PDF files are supported.' });
    await renderScreen();
    await fireEvent.press(screen.getAllByLabelText('Upload document')[0]!);
    await screen.findByText('Only PDF files are supported.');
    expect(mockBackend.callsTo('POST', '/api/compliance/documents')).toHaveLength(0);
  });

  it('does nothing when the picker is cancelled', async () => {
    mockPick.mockResolvedValue(null);
    await renderScreen();
    await fireEvent.press(screen.getAllByLabelText('Upload document')[0]!);
    expect(mockBackend.callsTo('POST', '/api/compliance/documents')).toHaveLength(0);
  });

  it('shows the server message when the upload is rejected', async () => {
    mockPick.mockResolvedValue({
      ok: true,
      part: { uri: 'file:///c/a.pdf', name: 'a.pdf', type: 'application/pdf' },
    });
    await renderScreen((be) =>
      be.failNext.set('POST /api/compliance/documents', {
        status: 400,
        body: { error: 'Only PDF files are supported.' },
      }),
    );
    await fireEvent.press(screen.getAllByLabelText('Upload document')[0]!);
    await screen.findByText('Only PDF files are supported.');
  });

  it('views a document through the PDF share flow', async () => {
    await renderScreen((be) => be.compliance.push(doc(7)));
    await fireEvent.press(await screen.findByLabelText('View'));
    expect(mockPdf).toHaveBeenCalledWith('/api/compliance/documents/7/file', 'file7');
  });

  it('shows the share failure message', async () => {
    mockPdf.mockResolvedValue({ ok: false, message: 'Could not open the PDF. Please try again.' });
    await renderScreen((be) => be.compliance.push(doc(7)));
    await fireEvent.press(await screen.findByLabelText('View'));
    await screen.findByText('Could not open the PDF. Please try again.');
  });

  it('verifies and removes verification', async () => {
    await renderScreen((be) => be.compliance.push(doc(7)));
    await fireEvent.press(await screen.findByLabelText('Verify'));
    await screen.findByText('Verified');
    expect(mockBackend.callsTo('PUT', '/api/compliance/documents/7/verify')[0]?.body).toEqual({
      verified: true,
    });
    await fireEvent.press(await screen.findByLabelText('Remove verification'));
    await screen.findByText('Uploaded');
    expect(mockBackend.callsTo('PUT', '/api/compliance/documents/7/verify')[1]?.body).toEqual({
      verified: false,
    });
  });

  it('asks before deleting and deletes only after confirming', async () => {
    await renderScreen((be) => be.compliance.push(doc(7)));
    await fireEvent.press(await screen.findByLabelText('Delete'));
    const alert = jest.mocked(Alert.alert);
    expect(alert).toHaveBeenCalledWith('Delete document', DELETE_CONFIRM, expect.any(Array));
    expect(mockBackend.callsTo('DELETE', '/api/compliance/documents/7')).toHaveLength(0);
    const buttons = alert.mock.calls[0]![2]!;
    buttons.find((b) => b.text === 'Delete')!.onPress!();
    await screen.findByText('Document removed.');
    expect(mockBackend.compliance).toHaveLength(0);
  });

  it('shows the server message when the delete is refused', async () => {
    await renderScreen((be) => {
      be.compliance.push(doc(7));
      be.failNext.set('DELETE /api/compliance/documents/7', {
        status: 403,
        body: { error: 'Verified documents can only be removed by a Superadmin.' },
      });
    });
    await fireEvent.press(await screen.findByLabelText('Delete'));
    jest.mocked(Alert.alert).mock.calls[0]![2]!.find((b) => b.text === 'Delete')!.onPress!();
    await screen.findByText(/Verified documents can only be removed/);
  });

  it('GST shows the monthly table and the annual filings', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByText('GST'));
    await screen.findByText('GSTR-3B');
    expect(screen.getByText('Annual Filings & Reconciliation')).toBeTruthy();
    expect(screen.getByText('GSTR-9 (Annual Return)')).toBeTruthy();
    expect(screen.getByText('GSTR-9C (Reconciliation Statement)')).toBeTruthy();
  });

  it('ITR asks for the eight financial years and keeps adding challans', async () => {
    mockPick.mockResolvedValue({
      ok: true,
      part: { uri: 'file:///c/c.pdf', name: 'c.pdf', type: 'application/pdf' },
    });
    await renderScreen();
    await fireEvent.press(screen.getByText('ITR'));
    await screen.findByText('Tax Payment Challan');
    const fys = mockBackend
      .callsTo('GET', '/api/compliance/documents')
      .map((c) => (c.params as { fy: string }).fy);
    expect(new Set(fys).size).toBeGreaterThanOrEqual(8);
    expect(screen.getByText('AY 2028–29')).toBeTruthy();
    expect(screen.queryByLabelText('Select Financial Year')).toBeNull();
    const add = screen.getAllByLabelText('Add multiple documents');
    expect(add).toHaveLength(8);
    await fireEvent.press(add[0]!);
    await screen.findByText('Document uploaded.');
    await waitFor(() => expect(screen.getAllByLabelText('Add multiple documents')).toHaveLength(8));
    expect(mockBackend.compliance[0]).toMatchObject({ category: 'INCOME_TAX', seq: 1 });
  });

  it('shows a generic message with retry on a server error', async () => {
    await renderScreen();
    mockBackend.failNext.set('GET /api/compliance/documents', {
      status: 500,
      body: { error: 'SQLITE boom' },
    });
    await fireEvent.press(screen.getByLabelText('Refresh'));
    await screen.findByText(/Something went wrong on the server/);
    expect(screen.queryByText(/SQLITE/)).toBeNull();
  });
});
