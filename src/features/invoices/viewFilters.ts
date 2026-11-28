import type { Invoice } from '@/api/invoices';

/** View Invoices: the web loads every invoice and filters, sorts and pages them on the client. */

export const INVOICES_PAGE_SIZE = 15;

export type InvoiceFilters = {
  firmId: string; // '' = all firms
  dateFrom: string; // yyyy-mm-dd or ''
  dateTo: string;
  buyer: string;
};

export const NO_FILTERS: InvoiceFilters = { firmId: '', dateFrom: '', dateTo: '', buyer: '' };

export const hasFilters = (f: InvoiceFilters) => !!(f.firmId || f.dateFrom || f.dateTo || f.buyer);

/** Firms that appear in the loaded invoices, by name (the web's Firm filter options). */
export function firmOptions(invoices: Invoice[]): { id: number; name: string }[] {
  const map = new Map<number, string>();
  invoices.forEach((i) => map.set(i.firm_id, i.firm_name_snapshot));
  return [...map.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Filtered, newest first (date, then invoice number). */
export function filterInvoices(invoices: Invoice[], f: InvoiceFilters): Invoice[] {
  const q = f.buyer.trim().toLowerCase();
  return invoices
    .filter((i) => !f.firmId || String(i.firm_id) === f.firmId)
    .filter((i) => !f.dateFrom || i.invoice_date >= f.dateFrom)
    .filter((i) => !f.dateTo || i.invoice_date <= f.dateTo)
    .filter(
      (i) =>
        !q ||
        i.client_company_snapshot.toLowerCase().includes(q) ||
        i.client_name_snapshot.toLowerCase().includes(q),
    )
    .sort(
      (a, b) =>
        b.invoice_date.localeCompare(a.invoice_date) ||
        b.invoice_number.localeCompare(a.invoice_number),
    );
}

export const pageOf = <T>(rows: T[], page: number): T[] =>
  rows.slice((page - 1) * INVOICES_PAGE_SIZE, page * INVOICES_PAGE_SIZE);

export const pageCount = (count: number) => Math.max(1, Math.ceil(count / INVOICES_PAGE_SIZE));

/** GST column of the list: CGST + SGST + IGST of the invoice. */
export const invoiceGst = (i: Invoice) => i.cgst_amount + i.sgst_amount + i.igst_amount;

export const countText = (shown: number, all: number, filtered: boolean) =>
  `${shown} ${shown === 1 ? 'invoice' : 'invoices'}${filtered ? ` (of ${all})` : ''}`;
