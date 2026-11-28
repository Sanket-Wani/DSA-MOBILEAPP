import { getGstReport, type GstRecord, type GstReport } from '@/api/reports';
import { formatDate } from '@/lib/format';

import { toCsv, type CsvCell } from './csv';
import type { ReportConfig } from './MonthlyReportScreen';

const whole = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 0 });

const HEADER = [
  'Invoice No',
  'Invoice Date',
  'Client / Trade Name',
  'Client GSTIN',
  'Taxable Value (INR)',
  'Billed GST (INR)',
  'CGST (INR)',
  'SGST (INR)',
  'IGST (INR)',
  'GST Received Date',
  'GST Collected (INR)',
  'Receiving GST Account',
  'GST Status',
];

const row = (r: GstRecord): CsvCell[] => [
  r.invoice_number,
  formatDate(r.invoice_date),
  r.trade_legal_name,
  r.gst_no || 'Unregistered',
  r.taxable_amount,
  r.invoice_gst_amount,
  r.cgst_amount,
  r.sgst_amount,
  r.igst_amount,
  formatDate(r.gst_received_date) || '—',
  r.accounts_gst_amount,
  r.gst_account_name || '—',
  r.gst_status || 'Pending',
];

/** The GST report: cards, empty text and export, from the web `GSTReport.tsx`. */
export const gstReport: ReportConfig<GstReport> = {
  title: 'GST report',
  subtitle:
    'Statutory GST outward supply and collection report derived directly from Accounts ledger data.',
  prefix: 'GST',
  load: getGstReport,
  count: (r) => r.records.length,
  cards: ({ summary: s }) => [
    { label: 'Total Taxable Value', value: whole(s.totalTaxable) },
    {
      label: 'Total GST Billed',
      value: whole(s.totalInvoiceGst),
      note: `CGST: ${whole(s.totalCgst)} | SGST: ${whole(s.totalSgst)} | IGST: ${whole(s.totalIgst)}`,
    },
    { label: 'Total GST Collected', value: whole(s.totalCollectedGst), tone: 'success' },
  ],
  empty: {
    title: 'No matching GST records found',
    message: 'No invoices or accounts entries exist for the selected firm and period.',
  },
  csv: ({ records, summary: s }) =>
    toCsv(HEADER, [
      ...records.map(row),
      [
        'TOTAL',
        '',
        '',
        '',
        s.totalTaxable,
        s.totalInvoiceGst,
        s.totalCgst,
        s.totalSgst,
        s.totalIgst,
        '',
        s.totalCollectedGst,
        '',
        '',
      ],
    ]),
};
