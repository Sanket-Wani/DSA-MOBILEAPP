import type { CreateInvoicePayload, InvoiceFile } from '@/api/invoices';
import type { Firm } from '@/api/masterData';

/**
 * Pure rules of the invoice sheet, copied from the web `CreateInvoices.tsx`. No money arithmetic
 * here: GST and totals come from the server's calculation.
 */

export const DEFAULT_SAC = '997159';
export const DEFAULT_CASE_SOURCE = 'Urban Money';
export const AUTO_NUMBER_TEXT = '(Auto-generated on Save)';

/** SAC description shown in Particulars (web rule). */
export function sacDescription(sac: string, rates: { sac_code: string; description: string }[]) {
  if (sac === '998311') return 'General Advisory Services and Agent Fees.';
  const found = rates.find((r) => r.sac_code === sac);
  return found?.description
    ? found.description
    : 'Financial Intermediary Service, Loan Processing Commission and Agent Fees.';
}

/** Loan account / MCF suggestions when a file is picked (only if the field is still empty). */
export const suggestedLoanAccount = (file: InvoiceFile) =>
  `LN-${file.code || file.id.replace(/[^0-9]/g, '') || '101'}`;
export const suggestedMcf = (file: InvoiceFile) => `MCF-${file.id.replace(/[^0-9]/g, '') || '101'}`;

export type InvoiceFormValues = {
  fileId: string;
  firmId: string;
  loanAccountNo: string;
  mcfNo: string;
  disbursementAmount: string;
  sac: string;
  taxableAmount: string;
  invoiceDate: string; // yyyy-mm-dd, or '' when the typed date is not valid
  reverseCharge: boolean;
};

/** The web's rule for enabling Save (a tax calculation must also be present). */
export function isInvoiceValid(v: InvoiceFormValues, hasCalculation: boolean): boolean {
  return (
    v.fileId.trim() !== '' &&
    v.firmId !== '' &&
    v.loanAccountNo.trim() !== '' &&
    v.mcfNo.trim() !== '' &&
    v.disbursementAmount !== '' &&
    Number(v.disbursementAmount) > 0 &&
    v.sac.trim() !== '' &&
    v.taxableAmount !== '' &&
    Number(v.taxableAmount) > 0 &&
    v.invoiceDate !== '' &&
    hasCalculation
  );
}

/** The POST body, exactly the web's (buyer and case details are not sent; the server uses the file). */
export function toInvoicePayload(v: InvoiceFormValues): CreateInvoicePayload {
  return {
    firm_id: Number(v.firmId),
    file_id: v.fileId.trim(),
    loan_account_no: v.loanAccountNo.trim(),
    mcf_no: v.mcfNo.trim(),
    disbursement_amount: Number(v.disbursementAmount),
    sac: v.sac.trim(),
    amount: Number(v.taxableAmount),
    invoice_date: v.invoiceDate,
    reverse_charge: v.reverseCharge,
  };
}

const isVinayak = (firm?: Pick<Firm, 'firm_name'>) => !!firm?.firm_name.includes('Vinayak');

/** The supplier block texts, with the web's defaults when the firm record lacks a field. */
export function supplierView(firm?: Firm) {
  const vinayak = isVinayak(firm);
  return {
    address:
      firm?.address ||
      'Office No. 502, Varun Capital,\nOff J. M. Road, Shivajinagar, Pune – 411005',
    contact: vinayak
      ? 'contact@vinayakassociates.in | www.vinayakassociates.in'
      : 'smeloans@mavincredit.com | www.mavincredit.com',
    gstin: firm ? firm.gstin : '27AAUCM0275A1ZH',
    cin: vinayak ? null : 'CIN U66190PN2025PTC247784',
    name: firm?.firm_name || 'Mavin Credits',
    bank: {
      bankName: firm?.bank_name || (vinayak ? 'ICICI Bank' : 'HDFC Bank'),
      accountName:
        firm?.account_name ||
        (vinayak ? 'Vinayak Associates' : 'Mavin Credit Consultant Private Limited'),
      accountNo: firm?.account_no || (vinayak ? '000405001234' : '50200012345678'),
      ifsc: firm?.ifsc_code || (vinayak ? 'ICIC0000004' : 'HDFC0000240'),
      branch: firm?.branch || 'Shivajinagar, Pune',
    },
    logo: vinayak ? ('vinayak' as const) : ('mavin' as const),
  };
}

/** Whole rupees with Indian grouping, as the web shows totals. */
export const whole = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: 0 });

/** Approved-file search of the File Ref field: id, company, client, product, bank. */
export function filterFiles<
  T extends {
    id: string;
    company_name: string;
    client_name: string;
    product_name: string;
    bank_name: string;
  },
>(files: T[], text: string): T[] {
  const q = text.trim().toLowerCase();
  if (!q) return files;
  return files.filter(
    (f) =>
      f.id.toLowerCase().includes(q) ||
      f.company_name.toLowerCase().includes(q) ||
      f.client_name.toLowerCase().includes(q) ||
      f.product_name.toLowerCase().includes(q) ||
      f.bank_name.toLowerCase().includes(q),
  );
}
