import type { PnlData, PnlLine } from '@/api/pnl';
import { toCsv, type CsvCell } from '@/features/reports/csv';

/**
 * Presentation logic of the P&L, copied 1:1 from DSA-Web `PnLStatement.tsx`. NOTE: the server sends
 * the monthly lines only; the subtotals (Total Revenue, Gross Profit, Operating Profit, Net
 * Profit), the period buckets and the percentages are computed here, as in the web. CLAUDE.md
 * section 7 says the client must not aggregate P&L; there is no server value for these, so the
 * owner's "exactly the web" instruction is followed and the conflict is recorded in the module
 * report. Parity tests pin the behaviour.
 */

export type PnlView = 'annual' | 'quarterly' | 'monthly';

export type PnlRow =
  | { kind: 'section'; label: string }
  | {
      kind: 'line';
      key: string;
      label: string;
      values: number[];
      depth: number;
      expandable?: boolean;
    }
  | { kind: 'subtotal' | 'result'; label: string; values: number[] };

export const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const sumArr = (lines: { values: number[] }[]) =>
  Array.from({ length: 12 }, (_, i) => lines.reduce((s, l) => s + (l.values[i] ?? 0), 0));
const minus = (a: number[], b: number[]) => a.map((v, i) => v - (b[i] ?? 0));
const plus = (a: number[], b: number[]) => a.map((v, i) => v + (b[i] ?? 0));
export const total = (v: number[]) => v.reduce((s, x) => s + x, 0);

/** Whole rupees, negatives in brackets, zero as an em dash. */
export const fmt = (n: number) => {
  const r = Math.round(n);
  if (r === 0) return '—';
  const s = Math.abs(r).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  return r < 0 ? `(${s})` : s;
};

export const pct = (n: number, base: number) => (base ? `${((n / base) * 100).toFixed(1)}%` : '—');

export function figuresOf(data: PnlData) {
  const revenue = sumArr(data.revenue);
  const direct = sumArr(data.direct_costs);
  const gross = minus(revenue, direct);
  const opex = sumArr(data.operating_expenses);
  const operating = minus(gross, opex);
  const other = sumArr(data.other_income);
  const net = plus(operating, other);
  return { revenue, direct, gross, opex, operating, other, net };
}
export type PnlFigures = ReturnType<typeof figuresOf>;

/** Column buckets of the chosen view (indexes into the 12 financial-year months). */
export function columnsOf(data: PnlData, view: PnlView): { label: string; idx: number[] }[] {
  if (view === 'monthly') {
    return data.months.map((ym, i) => {
      const [y = '', m = '1'] = ym.split('-');
      return { label: `${MONTH_ABBR[Number(m) - 1]} ${y.slice(2)}`, idx: [i] };
    });
  }
  if (view === 'quarterly') {
    return ['Q1 · Apr–Jun', 'Q2 · Jul–Sep', 'Q3 · Oct–Dec', 'Q4 · Jan–Mar'].map((label, q) => ({
      label,
      idx: [q * 3, q * 3 + 1, q * 3 + 2],
    }));
  }
  return [];
}

/** The statement rows in order, with the web's wording. `expanded` holds the open line keys. */
export function rowsOf(
  data: PnlData,
  figures: PnlFigures,
  expanded: ReadonlySet<string>,
): PnlRow[] {
  const out: PnlRow[] = [];
  const lines = (ls: PnlLine[]) =>
    ls.forEach((l) => {
      const hasKids = !!l.children && l.children.length > 0;
      out.push({
        kind: 'line',
        key: l.key,
        label: l.label,
        values: l.values,
        depth: 0,
        expandable: hasKids,
      });
      if (hasKids && expanded.has(l.key)) {
        l.children?.forEach((c) =>
          out.push({ kind: 'line', key: c.key, label: c.label, values: c.values, depth: 1 }),
        );
      }
    });

  out.push({ kind: 'section', label: 'Revenue' });
  lines(data.revenue);
  out.push({ kind: 'subtotal', label: 'Total Revenue', values: figures.revenue });

  out.push({ kind: 'section', label: 'Direct Costs' });
  lines(data.direct_costs);
  out.push({ kind: 'subtotal', label: 'Total Direct Costs', values: figures.direct });
  out.push({ kind: 'result', label: 'Gross Profit', values: figures.gross });

  out.push({ kind: 'section', label: 'Operating Expenses' });
  if (data.operating_expenses.length) lines(data.operating_expenses);
  else {
    out.push({
      kind: 'line',
      key: 'no-opex',
      label: 'No bank transactions tagged to expense ledger heads',
      values: Array<number>(12).fill(0),
      depth: 0,
    });
  }
  out.push({ kind: 'subtotal', label: 'Total Operating Expenses', values: figures.opex });
  out.push({ kind: 'result', label: 'Operating Profit', values: figures.operating });

  if (data.other_income.length) {
    out.push({ kind: 'section', label: 'Other Income' });
    lines(data.other_income);
    out.push({ kind: 'subtotal', label: 'Total Other Income', values: figures.other });
  }
  out.push({ kind: 'result', label: 'Net Profit', values: figures.net });
  return out;
}

/** The values of a row summed into the view's columns. */
export const cellValues = (columns: { idx: number[] }[], values: number[]) =>
  columns.map((c) => c.idx.reduce((s, i) => s + (values[i] ?? 0), 0));

/** The four summary tiles. */
export function tilesOf(data: PnlData, figures: PnlFigures) {
  const revenueTotal = total(figures.revenue);
  const netTotal = total(figures.net);
  const n = data.invoice_count;
  return [
    { label: 'Total Revenue', value: revenueTotal, sub: `${n} invoice${n === 1 ? '' : 's'}` },
    {
      label: 'Gross Profit',
      value: total(figures.gross),
      sub: `${pct(total(figures.gross), revenueTotal)} margin`,
    },
    {
      label: 'Operating Expenses',
      value: total(figures.opex),
      sub: `${pct(total(figures.opex), revenueTotal)} of revenue`,
    },
    {
      label: 'Net Profit',
      value: netTotal,
      sub: `${pct(netTotal, revenueTotal)} margin`,
      status: netTotal >= 0 ? ('profit' as const) : ('loss' as const),
    },
  ];
}

/** Tile value text: the web shows 0 instead of a dash. */
export const tileValue = (n: number) => (fmt(n) === '—' ? '0' : fmt(n));

export const subtitleOf = (data: PnlData) =>
  `FY ${data.fy_label} · Apr ${data.fy} – Mar ${data.fy + 1} · Amounts in INR`;

/** The export: the web's layout (title, units, header, rows) as CSV. */
export function pnlCsv(data: PnlData, view: PnlView, expanded: ReadonlySet<string>): string {
  const figures = figuresOf(data);
  const columns = columnsOf(data, view);
  const revenueTotal = total(figures.revenue);
  const header = [
    'Particulars',
    ...columns.map((c) => c.label),
    'Total',
    ...(view === 'annual' ? ['% of Revenue'] : []),
  ];
  const body: CsvCell[][] = rowsOf(data, figures, expanded).map((r) => {
    if (r.kind === 'section') return [r.label.toUpperCase()];
    const label = r.kind === 'line' && r.depth ? `    ${r.label}` : r.label;
    const t = Math.round(total(r.values));
    return [
      label,
      ...cellValues(columns, r.values).map((v) => Math.round(v)),
      t,
      ...(view === 'annual' ? [revenueTotal ? +((t / revenueTotal) * 100).toFixed(1) : ''] : []),
    ];
  });
  const lines: CsvCell[][] = [
    [`Profit & Loss Statement — FY ${data.fy_label}`],
    ['Amounts in INR'],
    [],
    header,
    ...body,
  ];
  // toCsv writes a header row then rows; the title lines come first, so pass them as rows.
  const [first = [], ...rest] = lines;
  return toCsv(first.map(String), rest);
}

export const pnlFileName = (data: PnlData, view: PnlView) => `PnL_FY_${data.fy_label}_${view}.csv`;
