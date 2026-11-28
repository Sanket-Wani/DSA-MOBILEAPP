import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getGstReport, getTdsReport } from '@/api/reports';
import { gstReport } from '@/features/reports/gst';
import { GstReportScreen } from '@/features/reports/GstReportScreen';
import { tdsReport } from '@/features/reports/tds';
import { TdsReportScreen } from '@/features/reports/TdsReportScreen';
import { toCsv, reportFileName } from '@/features/reports/csv';
import { MONTHS, YEARS, currentPeriod, monthLabel } from '@/features/reports/periods';

import { makeBackend, type FakeBackend } from '../helpers/fakeBackend';

let mockBackend: FakeBackend;
const mockShare = jest.fn();

jest.mock('@/api/client', () => ({
  ...jest.requireActual('@/api/client'),
  getApiClient: () => mockBackend.client,
}));
jest.mock('@/lib/shareFile', () => ({ shareTextFile: (...a: unknown[]) => mockShare(...a) }));

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const rec = (n: number, over: Record<string, unknown> = {}) => ({
  invoice_id: `i${n}`,
  invoice_number: `INV/2026-27/000${n}`,
  invoice_date: '2026-11-13',
  firm_id: 1,
  year: 2026,
  month: 11,
  trade_legal_name: `Trade, "Co" ${n}`,
  gst_no: n === 2 ? '' : '27AABCK4321E1Z0',
  taxable_amount: 100000,
  invoice_gst_amount: 18000,
  cgst_amount: 9000,
  sgst_amount: 9000,
  igst_amount: 0,
  gst_received_date: n === 1 ? '2026-11-20' : null,
  accounts_gst_amount: n === 1 ? 18000 : 0,
  gst_account_name: n === 1 ? 'HDFC Current' : null,
  gst_status: n === 1 ? 'Collected' : 'Pending',
  ...over,
});

async function renderReport(setup?: (be: FakeBackend) => void, Screen = GstReportScreen) {
  mockBackend = makeBackend();
  setup?.(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <Screen />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Firm *')).toHaveAccessibilityValue({ text: 'Mavin Credits' }),
  );
}

const press = (name: string | RegExp, index = 0) =>
  fireEvent.press(screen.getAllByRole('button', { name })[index]!);

beforeEach(() => mockShare.mockReset().mockResolvedValue({ ok: true }));

describe('CSV export helpers', () => {
  it('quotes commas, quotes and line breaks, and starts with a byte-order mark', () => {
    const csv = toCsv(
      ['A', 'B'],
      [
        ['x,y', 'say "hi"'],
        ['line\nbreak', 3],
      ],
    );
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toBe('﻿A,B\r\n"x,y","say ""hi"""\r\n"line\nbreak",3\r\n');
  });

  it('names the file like the web (with .csv)', () => {
    expect(reportFileName('GST', 'Mavin Credits', '2026', '11')).toBe(
      'GST_Report_Mavin_Credits_2026_M11.csv',
    );
  });

  it('has the web month, year and default period', () => {
    expect(MONTHS[10]).toEqual({ value: '11', label: '11 - November' });
    expect(YEARS.map((y) => y.value)).toEqual(['2024', '2025', '2026', '2027']);
    expect(currentPeriod(new Date(2026, 10, 27))).toEqual({ month: '11', year: '2026' });
    expect(monthLabel('3')).toBe('03 - March');
  });
});

describe('GST report API and export columns', () => {
  it('asks the server for the firm, year and month and reads rows and totals', async () => {
    const be = makeBackend();
    be.gstRecords = [rec(1), rec(2), rec(3, { month: 10 })];
    const report = await getGstReport({ firmId: '1', year: '2026', month: '11' }, be.client);
    expect(be.calls[0]?.params).toEqual({ firm_id: '1', year: '2026', month: '11' });
    expect(report.records).toHaveLength(2);
    expect(report.summary).toMatchObject({
      totalTaxable: 200000,
      totalInvoiceGst: 36000,
      totalCollectedGst: 18000,
    });
  });

  it('exports the web columns, the Unregistered / dash fallbacks and a TOTAL row', async () => {
    const be = makeBackend();
    be.gstRecords = [rec(1), rec(2)];
    const csv = gstReport.csv(
      await getGstReport({ firmId: '1', year: '2026', month: '11' }, be.client),
    );
    const lines = csv.replace('﻿', '').trim().split('\r\n');
    expect(lines[0]).toBe(
      'Invoice No,Invoice Date,Client / Trade Name,Client GSTIN,Taxable Value (INR),Billed GST (INR),CGST (INR),SGST (INR),IGST (INR),GST Received Date,GST Collected (INR),Receiving GST Account,GST Status',
    );
    expect(lines[1]).toContain(
      'INV/2026-27/0001,13 Nov 2026,"Trade, ""Co"" 1",27AABCK4321E1Z0,100000,18000,9000,9000,0,20 Nov 2026,18000,HDFC Current,Collected',
    );
    expect(lines[2]).toContain(',Unregistered,'); // blank GSTIN
    expect(lines[2]).toContain(',—,0,—,Pending'); // no received date / account
    expect(lines[3]).toBe('TOTAL,,,,200000,36000,18000,18000,0,,18000,,');
  });
});

describe('GST report screen', () => {
  it('opens with the web filters and no results until View Report', async () => {
    await renderReport();
    expect(screen.getByText('GST report')).toBeOnTheScreen();
    expect(
      screen.getByText(/Statutory GST outward supply and collection report/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Month *')).toHaveAccessibilityValue({
      text: monthLabel(currentPeriod().month),
    });
    expect(screen.queryByText('Total Taxable Value')).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/ })).toBeNull();
  });

  it('shows the three summary cards (server totals) and both export buttons', async () => {
    await renderReport((be) => {
      be.gstRecords = [rec(1), rec(2)];
    });
    await press('Month *');
    await fireEvent.press(screen.getByRole('radio', { name: '11 - November' }));
    await press('Year *');
    await fireEvent.press(screen.getByRole('radio', { name: '2026' }));
    await press('View Report');

    expect(await screen.findByText('Total Taxable Value')).toBeOnTheScreen();
    expect(screen.getByText('2,00,000')).toBeOnTheScreen();
    expect(screen.getByText('Total GST Billed')).toBeOnTheScreen();
    expect(screen.getByText('36,000')).toBeOnTheScreen();
    expect(screen.getByText('CGST: 18,000 | SGST: 18,000 | IGST: 0')).toBeOnTheScreen();
    expect(screen.getByText('Total GST Collected')).toBeOnTheScreen();
    expect(screen.getByText('Export to Excel')).toBeOnTheScreen();
    expect(screen.getByText('Export in Excel Format')).toBeOnTheScreen();
    expect(mockBackend.callsTo('GET', '/api/reports/gst')[0]?.params).toEqual({
      firm_id: '1',
      year: '2026',
      month: '11',
    });
  });

  it('shares the report file when Export is pressed, and shows a message if sharing fails', async () => {
    await renderReport((be) => {
      be.gstRecords = [rec(1)];
    });
    await press('Month *');
    await fireEvent.press(screen.getByRole('radio', { name: '11 - November' }));
    await press('Year *');
    await fireEvent.press(screen.getByRole('radio', { name: '2026' }));
    await press('View Report');
    await screen.findByText('Total Taxable Value');

    await press('Export to Excel');
    expect(mockShare).toHaveBeenCalledTimes(1);
    const spec = mockShare.mock.calls[0]?.[0] as {
      fileName: string;
      mimeType: string;
      content: string;
    };
    expect(spec.fileName).toBe('GST_Report_Mavin_Credits_2026_M11.csv');
    expect(spec.mimeType).toBe('text/csv');
    expect(spec.content).toContain('INV/2026-27/0001');

    mockShare.mockResolvedValueOnce({ ok: false, step: 'x', reason: 'y' });
    await press('Export in Excel Format');
    expect(
      await screen.findByText('Could not share the report file on this device.'),
    ).toBeOnTheScreen();
  });

  it('says so when there are no matching records, with no cards or export', async () => {
    await renderReport();
    await press('Month *');
    await fireEvent.press(screen.getByRole('radio', { name: '03 - March' }));
    await press('Year *');
    await fireEvent.press(screen.getByRole('radio', { name: '2026' }));
    await press('View Report');
    expect(await screen.findByText('No matching GST records found')).toBeOnTheScreen();
    expect(
      screen.getByText('No invoices or accounts entries exist for the selected firm and period.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Export/ })).toBeNull();
  });

  it('shows a server error message, and a generic one for a 5xx', async () => {
    await renderReport();
    mockBackend.failNext.set('GET /api/reports/gst', {
      status: 400,
      body: { error: 'Invalid filter parameters' },
    });
    await press('View Report');
    expect(await screen.findByText('Invalid filter parameters')).toBeOnTheScreen();
    mockBackend.failNext.set('GET /api/reports/gst', {
      status: 500,
      body: { error: 'SQLITE boom' },
    });
    await press('View Report');
    expect(await screen.findByText(/Something went wrong on the server/)).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).toBeNull();
  });
});

const tds = (n: number, over: Record<string, unknown> = {}) => ({
  invoice_id: `t${n}`,
  invoice_number: `INV/2026-27/000${n}`,
  invoice_date: '2026-11-13',
  firm_id: 1,
  year: 2026,
  month: 11,
  firm_name: 'Mavin Credits',
  trade_legal_name: `Buyer ${n}`,
  gst_no: n === 2 ? '' : '27AABCK4321E1Z0',
  invoice_total: 118000,
  tds_amount: n === 1 ? 2000 : n === 2 ? 3000 : 500,
  tds_recovery_status: n === 1 ? 'Recovered' : n === 2 ? 'Pending' : 'Claimed in Return',
  ...over,
});

describe('TDS report API and export columns', () => {
  it('reads rows and the server totals', async () => {
    const be = makeBackend();
    be.tdsRecords = [tds(1), tds(2), tds(3), tds(4, { month: 10 })];
    const report = await getTdsReport({ firmId: '1', year: '2026', month: '11' }, be.client);
    expect(be.calls[0]?.params).toEqual({ firm_id: '1', year: '2026', month: '11' });
    expect(report.records).toHaveLength(3);
    expect(report.summary).toEqual({ totalTds: 5500, totalRecovered: 2000, totalPending: 3000 });
  });

  it('exports the web columns, the Unregistered fallback and the TOTAL row with the recovery note', async () => {
    const be = makeBackend();
    be.tdsRecords = [tds(1), tds(2)];
    const csv = tdsReport.csv(
      await getTdsReport({ firmId: '1', year: '2026', month: '11' }, be.client),
    );
    const lines = csv.replace('\uFEFF', '').trim().split('\r\n');
    expect(lines[0]).toBe(
      'Invoice No,Firm,Client / Trade Name,Client GSTIN,Invoice Date,Invoice Total (INR),TDS Amount (INR),Recovery Status',
    );
    expect(lines[1]).toBe(
      'INV/2026-27/0001,Mavin Credits,Buyer 1,27AABCK4321E1Z0,13 Nov 2026,118000,2000,Recovered',
    );
    expect(lines[2]).toBe(
      'INV/2026-27/0002,Mavin Credits,Buyer 2,Unregistered,13 Nov 2026,118000,3000,Pending',
    );
    expect(lines[3]).toBe('TOTAL,,,,,0,5000,Recovered: INR 2000 | Pending: INR 3000');
  });
});

describe('TDS report screen', () => {
  const generate = async () => {
    await press('Month *');
    await fireEvent.press(screen.getByRole('radio', { name: '11 - November' }));
    await press('Year *');
    await fireEvent.press(screen.getByRole('radio', { name: '2026' }));
    await press('View Report');
  };

  it('has the web title, filters and three cards with the server totals', async () => {
    await renderReport((be) => {
      be.tdsRecords = [tds(1), tds(2)];
    }, TdsReportScreen);
    expect(screen.getByText('TDS report')).toBeOnTheScreen();
    expect(
      screen.getByText(/Statutory TDS deductions and recovery reconciliation/),
    ).toBeOnTheScreen();
    await generate();
    expect(await screen.findByText('Total TDS Deducted')).toBeOnTheScreen();
    expect(screen.getByText('5,000')).toBeOnTheScreen();
    expect(screen.getByText('TDS Recovered')).toBeOnTheScreen();
    expect(screen.getByText('2,000')).toBeOnTheScreen();
    expect(screen.getByText('TDS Recovery Pending')).toBeOnTheScreen();
    expect(screen.getByText('3,000')).toBeOnTheScreen();
    expect(mockBackend.callsTo('GET', '/api/reports/tds')).toHaveLength(1);
  });

  it('shares a TDS_Report file and shows the empty text when nothing matches', async () => {
    await renderReport((be) => {
      be.tdsRecords = [tds(1)];
    }, TdsReportScreen);
    await generate();
    await screen.findByText('Total TDS Deducted');
    await press('Export to Excel');
    expect((mockShare.mock.calls[0]?.[0] as { fileName: string }).fileName).toBe(
      'TDS_Report_Mavin_Credits_2026_M11.csv',
    );

    await press('Month *');
    await fireEvent.press(screen.getByRole('radio', { name: '03 - March' }));
    await press('View Report');
    expect(await screen.findByText('No matching TDS records found')).toBeOnTheScreen();
    expect(
      screen.getByText('No invoices or TDS entries found for the selected firm and period.'),
    ).toBeOnTheScreen();
  });
});
