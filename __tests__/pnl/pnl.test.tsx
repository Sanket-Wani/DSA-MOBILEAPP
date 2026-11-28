import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getPnl, setFolderCategory, type PnlData } from '@/api/pnl';
import { PnlScreen } from '@/features/pnl/PnlScreen';
import {
  cellValues,
  columnsOf,
  figuresOf,
  fmt,
  pct,
  pnlCsv,
  pnlFileName,
  rowsOf,
  subtitleOf,
  tileValue,
  tilesOf,
  total,
} from '@/features/pnl/pnl';

import { emptyPnl, makeBackend, type FakeBackend } from '../helpers/fakeBackend';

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

const v = (pairs: Record<number, number>) => Array.from({ length: 12 }, (_, i) => pairs[i] ?? 0);

/** Apr: revenue 100,000 and 50,000; sub-commission 10,000; rent 20,000 (+ child); interest income 5,000. */
function sample(): PnlData {
  const base = emptyPnl();
  return {
    ...base,
    revenue: [
      {
        key: 'firm-1',
        label: 'Commission income — Mavin Credits',
        values: v({ 0: 100000, 1: 50000 }),
      },
    ],
    direct_costs: [
      { key: 'sub-commission', label: 'Sub-commission paid', values: v({ 0: 10000 }) },
    ],
    operating_expenses: [
      {
        key: 'folder-1',
        label: 'Rent',
        values: v({ 0: 20000 }),
        children: [{ key: 'head-3', label: 'Office rent', values: v({ 0: 20000 }) }],
      },
    ],
    other_income: [{ key: 'folder-2', label: 'Interest', values: v({ 1: 5000 }) }],
    uncategorised: { count: 2, debits: v({ 0: 700 }), credits: v({ 1: 300 }) },
    memo: {
      gst_output: v({ 0: 18000, 1: 9000 }),
      tds_receivable: v({ 0: 2000 }),
      tds_on_sub_commission: v({ 0: 1000 }),
    },
    invoice_count: 2,
    folders: [
      { id: 1, name: 'Rent', category: 'expense' },
      { id: 2, name: 'Interest', category: 'income' },
    ],
  } as unknown as PnlData;
}

async function renderPnl(setup?: (be: FakeBackend) => void) {
  mockBackend = makeBackend();
  mockBackend.pnl = sample() as unknown as FakeBackend['pnl'];
  setup?.(mockBackend);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}>
        <PnlScreen />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('2 invoices');
}

const press = (name: string | RegExp, index = 0) =>
  fireEvent.press(screen.getAllByRole('button', { name })[index]!);

beforeEach(() => mockShare.mockReset().mockResolvedValue({ ok: true }));

describe('P&L logic (as the web)', () => {
  const data = sample();
  const figs = figuresOf(data);

  it('derives gross, operating and net profit from the server lines', () => {
    expect(total(figs.revenue)).toBe(150000);
    expect(total(figs.direct)).toBe(10000);
    expect(total(figs.gross)).toBe(140000);
    expect(total(figs.opex)).toBe(20000);
    expect(total(figs.operating)).toBe(120000);
    expect(total(figs.other)).toBe(5000);
    expect(total(figs.net)).toBe(125000);
  });

  it('formats like the web: dash for zero, brackets for negatives, en-IN grouping', () => {
    expect(fmt(0)).toBe('—');
    expect(fmt(0.4)).toBe('—');
    expect(fmt(1234567)).toBe('12,34,567');
    expect(fmt(-1500.4)).toBe('(1,500)');
    expect(pct(25, 200)).toBe('12.5%');
    expect(pct(5, 0)).toBe('—');
    expect(tileValue(0)).toBe('0');
    expect(tileValue(-2500)).toBe('(2,500)');
  });

  it('buckets the 12 months by view', () => {
    expect(columnsOf(data, 'annual')).toEqual([]);
    const q = columnsOf(data, 'quarterly');
    expect(q.map((c) => c.label)).toEqual([
      'Q1 · Apr–Jun',
      'Q2 · Jul–Sep',
      'Q3 · Oct–Dec',
      'Q4 · Jan–Mar',
    ]);
    expect(cellValues(q, figs.revenue)[0]).toBe(150000);
    const m = columnsOf(data, 'monthly');
    expect(m.map((c) => c.label).slice(0, 2)).toEqual(['Apr 26', 'May 26']);
    expect(m.at(-1)?.label).toBe('Mar 27');
  });

  it('lists the rows in order and opens child lines only when expanded', () => {
    const closed = rowsOf(data, figs, new Set()).map((r) =>
      r.kind === 'section' ? `# ${r.label}` : r.label,
    );
    expect(closed).toEqual([
      '# Revenue',
      'Commission income — Mavin Credits',
      'Total Revenue',
      '# Direct Costs',
      'Sub-commission paid',
      'Total Direct Costs',
      'Gross Profit',
      '# Operating Expenses',
      'Rent',
      'Total Operating Expenses',
      'Operating Profit',
      '# Other Income',
      'Interest',
      'Total Other Income',
      'Net Profit',
    ]);
    expect(
      rowsOf(data, figs, new Set(['folder-1'])).some(
        (r) => r.kind === 'line' && r.label === 'Office rent',
      ),
    ).toBe(true);
  });

  it('says so when there are no expense lines and drops Other Income when empty', () => {
    const bare = { ...data, operating_expenses: [], other_income: [] };
    const rows = rowsOf(bare, figuresOf(bare), new Set());
    expect(
      rows.some(
        (r) =>
          r.kind === 'line' && r.label === 'No bank transactions tagged to expense ledger heads',
      ),
    ).toBe(true);
    expect(rows.some((r) => r.kind === 'section' && r.label === 'Other Income')).toBe(false);
  });

  it('builds the four tiles with margins and a profit / loss status', () => {
    const [rev, gross, opex, net] = tilesOf(data, figs);
    expect(rev).toMatchObject({ label: 'Total Revenue', value: 150000, sub: '2 invoices' });
    expect(gross?.sub).toBe('93.3% margin');
    expect(opex?.sub).toBe('13.3% of revenue');
    expect(net).toMatchObject({ value: 125000, status: 'profit', sub: '83.3% margin' });
    const loss = { ...data, revenue: [], invoice_count: 1 };
    const l = tilesOf(loss, figuresOf(loss));
    expect(l[0]?.sub).toBe('1 invoice');
    expect(l[3]).toMatchObject({ status: 'loss', sub: '—  margin'.replace('  ', ' ') });
  });

  it('writes the subtitle and exports the web layout as CSV', () => {
    expect(subtitleOf(data)).toBe('FY 2026-27 · Apr 2026 – Mar 2027 · Amounts in INR');
    expect(pnlFileName(data, 'annual')).toBe('PnL_FY_2026-27_annual.csv');
    const lines = pnlCsv(data, 'annual', new Set(['folder-1']))
      .replace('﻿', '')
      .trim()
      .split('\r\n');
    expect(lines[0]).toBe('Profit & Loss Statement — FY 2026-27');
    expect(lines[1]).toBe('Amounts in INR');
    expect(lines[2]).toBe('');
    expect(lines[3]).toBe('Particulars,Total,% of Revenue');
    expect(lines[4]).toBe('REVENUE');
    expect(lines[5]).toBe('Commission income — Mavin Credits,150000,100');
    expect(lines).toContain('    Office rent,20000,13.3'); // children are indented
    expect(lines.at(-1)).toBe('Net Profit,125000,83.3');
    const monthly = pnlCsv(data, 'monthly', new Set()).replace('﻿', '').split('\r\n')[3] ?? '';
    expect(monthly.startsWith('Particulars,Apr 26,May 26')).toBe(true);
    expect(monthly.endsWith(',Total')).toBe(true); // no % column outside Annual
  });
});

describe('P&L API', () => {
  it('asks for a financial year when one is chosen and classifies a folder', async () => {
    const be = makeBackend();
    be.pnl = sample() as unknown as FakeBackend['pnl'];
    expect((await getPnl(undefined, be.client)).fy).toBe(2026);
    expect(be.calls[0]?.params).toEqual({});
    expect((await getPnl(2025, be.client)).fy_label).toBe('2025-26');
    expect(be.calls[1]?.params).toEqual({ fy: 2025 });

    await setFolderCategory(1, 'exclude', be.client);
    expect(be.callsTo('PUT', '/api/pnl/folders/1')[0]?.body).toEqual({ category: 'exclude' });
    expect(be.pnl.folders[0]?.category).toBe('exclude');
    await expect(setFolderCategory(99, 'income', be.client)).rejects.toMatchObject({
      kind: 'notFound',
    });
  });
});

describe('P&L screen', () => {
  it('shows the title, subtitle, tiles, notice, annual table and memo', async () => {
    await renderPnl();
    expect(screen.getByText('Profit & Loss Statement')).toBeOnTheScreen();
    expect(screen.getByText('FY 2026-27 · Apr 2026 – Mar 2027 · Amounts in INR')).toBeOnTheScreen();
    expect(screen.getByText('2 invoices')).toBeOnTheScreen();
    expect(screen.getByText('93.3% margin')).toBeOnTheScreen();
    expect(screen.getByText('Profit')).toBeOnTheScreen();
    expect(screen.getByText(/have no ledger head and are not included/)).toBeOnTheScreen();
    expect(screen.getAllByText('FY 2026-27')).toHaveLength(2); // the year picker and the annual total column
    expect(screen.getByText('% of Revenue')).toBeOnTheScreen();
    for (const t of [
      'Total Revenue',
      'Gross Profit',
      'Operating Profit',
      'Net Profit',
      'Total Other Income',
    ]) {
      expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('Memo: tax balances (not part of profit)')).toBeOnTheScreen();
    expect(screen.getByText('27,000')).toBeOnTheScreen(); // GST charged
    expect(screen.getByText('TDS deducted on sub-commission (payable)')).toBeOnTheScreen();
  });

  it('switches the period columns', async () => {
    await renderPnl();
    await fireEvent.press(screen.getByRole('radio', { name: 'Quarterly' }));
    expect(screen.getByText('Q1 · Apr–Jun')).toBeOnTheScreen();
    expect(screen.queryByText('% of Revenue')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Monthly' }));
    expect(screen.getByText('Apr 26')).toBeOnTheScreen();
    expect(screen.getByText('Mar 27')).toBeOnTheScreen();
  });

  it('expands a folder line to show its ledger heads', async () => {
    await renderPnl();
    expect(screen.queryByText('Office rent')).toBeNull();
    await press('Rent');
    expect(screen.getByText('Office rent')).toBeOnTheScreen();
    await press('Rent');
    expect(screen.queryByText('Office rent')).toBeNull();
  });

  it('loads another financial year', async () => {
    await renderPnl();
    await press('Financial year');
    await fireEvent.press(screen.getByRole('radio', { name: 'FY 2025-26' }));
    expect(
      await screen.findByText('FY 2025-26 · Apr 2025 – Mar 2026 · Amounts in INR'),
    ).toBeOnTheScreen();
    expect(mockBackend.callsTo('GET', '/api/pnl').at(-1)?.params).toEqual({ fy: 2025 });
  });

  it('exports and reports a share failure', async () => {
    await renderPnl();
    await press('Export');
    const spec = mockShare.mock.calls[0]?.[0] as { fileName: string; content: string };
    expect(spec.fileName).toBe('PnL_FY_2026-27_annual.csv');
    expect(spec.content).toContain('Net Profit,125000,83.3');
    mockShare.mockResolvedValueOnce({ ok: false, step: 'x', reason: 'y' });
    await press('Export');
    expect(
      await screen.findByText('Could not share the P&L file on this device.'),
    ).toBeOnTheScreen();
  });

  it('changes a ledger folder category and refreshes', async () => {
    await renderPnl();
    await press('Ledger mapping');
    expect(
      screen.getByText(/Choose how bank transactions under each master ledger folder appear/),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Rent category')).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Exclude' })[0]!);
    await waitFor(() => expect(mockBackend.callsTo('PUT', '/api/pnl/folders/1')).toHaveLength(1));
    expect(mockBackend.callsTo('PUT', '/api/pnl/folders/1')[0]?.body).toEqual({
      category: 'exclude',
    });
    await waitFor(() => expect(mockBackend.callsTo('GET', '/api/pnl').length).toBeGreaterThan(1));
    // pressing the category that is already chosen does nothing
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Income' })[1]!);
    expect(mockBackend.callsTo('PUT', '/api/pnl/folders/2')).toHaveLength(0);
  });

  it('shows the web text when there are no ledger folders', async () => {
    await renderPnl((be) => {
      be.pnl.folders = [];
    });
    await press('Ledger mapping');
    expect(screen.getByText(/No ledger folders yet/)).toBeOnTheScreen();
  });

  it('shows the server message if a category change fails', async () => {
    await renderPnl();
    await press('Ledger mapping');
    mockBackend.failNext.set('PUT /api/pnl/folders/1', {
      status: 400,
      body: { error: 'Category must be expense, income or exclude.' },
    });
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Exclude' })[0]!);
    expect(
      await screen.findByText('Category must be expense, income or exclude.'),
    ).toBeOnTheScreen();
  });

  it('shows a generic error with retry on a server failure', async () => {
    mockBackend = makeBackend();
    mockBackend.failNext.set('GET /api/pnl', { status: 500, body: { error: 'SQLITE boom' } });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <SafeAreaProvider initialMetrics={metrics}>
          <PnlScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/Something went wrong on the server/)).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).toBeNull();
  });
});
