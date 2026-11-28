import { getTdsReport, type TdsRecord, type TdsReport } from '@/api/reports';
import { formatDate } from '@/lib/format';

import { toCsv, type CsvCell } from './csv';
import type { ReportConfig } from './MonthlyReportScreen';

const whole = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 0 });

const HEADER = [
  'Invoice No',
  'Firm',
  'Client / Trade Name',
  'Client GSTIN',
  'Invoice Date',
  'Invoice Total (INR)',
  'TDS Amount (INR)',
  'Recovery Status',
];

const row = (r: TdsRecord): CsvCell[] => [
  r.invoice_number,
  r.firm_name,
  r.trade_legal_name,
  r.gst_no || 'Unregistered',
  formatDate(r.invoice_date),
  r.invoice_total,
  r.tds_amount,
  r.tds_recovery_status || 'Pending',
];

/** The TDS report: cards, empty text and export, from the web `TDSReport.tsx`. */
export const tdsReport: ReportConfig<TdsReport> = {
  title: 'TDS report',
  subtitle:
    'Statutory TDS deductions and recovery reconciliation linked to Accounts ledger entries.',
  prefix: 'TDS',
  load: getTdsReport,
  count: (r) => r.records.length,
  cards: ({ summary: s }) => [
    { label: 'Total TDS Deducted', value: whole(s.totalTds) },
    { label: 'TDS Recovered', value: whole(s.totalRecovered), tone: 'success' },
    { label: 'TDS Recovery Pending', value: whole(s.totalPending), tone: 'warning' },
  ],
  empty: {
    title: 'No matching TDS records found',
    message: 'No invoices or TDS entries found for the selected firm and period.',
  },
  csv: ({ records, summary: s }) =>
    toCsv(HEADER, [
      ...records.map(row),
      [
        'TOTAL',
        '',
        '',
        '',
        '',
        0,
        s.totalTds,
        `Recovered: INR ${s.totalRecovered} | Pending: INR ${s.totalPending}`,
      ],
    ]),
};
