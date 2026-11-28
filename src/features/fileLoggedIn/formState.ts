import type { FilePayload, FileRecord } from '@/api/files';
import type { Bank, Firm, MasterData, Product, SalesMember } from '@/api/masterData';

/** Default status of a newly created file (the form has no status control, as in the web). */
export const DEFAULT_STATUS = 'WIP (Work in Progress)';

export type BankRow = {
  bank_id: string;
  bank_manager_name: string;
  /** Not shown in the form; kept so an update does not wipe it (PUT replaces the record). */
  sanction_loan_amount: string;
};

export type FormState = {
  productId: string;
  firmId: string;
  salesMemberId: string;
  /** dd/mm/yyyy of today for a new file, the file's own date when editing. Read-only. */
  loginDate: string;
  companyName: string;
  clientName: string;
  gstNo: string;
  code: string;
  source: string;
  banks: BankRow[];
  status: string;
  /** Not shown; carried through updates. */
  clientEmail: string;
  clientPhone: string;
};

const first = <T extends { id: number }>(list: T[]) => (list[0] ? String(list[0].id) : '');
const pad = (n: number) => String(n).padStart(2, '0');

/** Defaults of "New File Entry": first product / firm / sales member / bank, today's date. */
export function newFormState(master: MasterData, today: Date = new Date()): FormState {
  return {
    productId: first<Product>(master.products),
    firmId: master.firms.length > 0 ? first<Firm>(master.firms) : '1',
    salesMemberId: first<SalesMember>(master.salesMembers),
    loginDate: `${pad(today.getDate())}/${pad(today.getMonth() + 1)}/${today.getFullYear()}`,
    companyName: '',
    clientName: '',
    gstNo: '',
    code: '',
    source: '',
    banks: [
      { bank_id: first<Bank>(master.banks), bank_manager_name: '', sanction_loan_amount: '0' },
    ],
    status: DEFAULT_STATUS,
    clientEmail: '',
    clientPhone: '',
  };
}

/** Form values of an existing file (web `handleOpenFileDetails`). */
export function formFromRecord(file: FileRecord, master: MasterData): FormState {
  const resolveBankId = (id: number | null | undefined, name: string) => {
    if (!id && !name) return first<Bank>(master.banks);
    const match = master.banks.find(
      (b) => b.id === id || (name && b.bank_name.toLowerCase() === name.toLowerCase()),
    );
    return match ? String(match.id) : String(id ?? '');
  };
  const banks: BankRow[] =
    file.banks && file.banks.length > 0
      ? file.banks.map((b) => ({
          bank_id: resolveBankId(b.bank_id, b.bank_name),
          bank_manager_name: b.bank_manager_name,
          sanction_loan_amount: String(b.sanction_loan_amount || ''),
        }))
      : [
          {
            bank_id: resolveBankId(file.bank_id, file.bank_name),
            bank_manager_name: file.bank_manager_name,
            sanction_loan_amount: String(file.sanction_loan_amount || ''),
          },
        ];
  return {
    productId: String(file.product_id || ''),
    firmId: String(file.firm_id || '1'),
    salesMemberId: String(file.sales_member_id || ''),
    loginDate: file.login_date,
    companyName: file.company_name,
    clientName: file.client_name,
    gstNo: file.gst_no === 'URP' ? '' : file.gst_no,
    code: file.code,
    source: file.source,
    banks,
    status: file.status || DEFAULT_STATUS,
    clientEmail: file.client_email,
    clientPhone: file.client_phone,
  };
}

export const emptyBankRow = (master: MasterData): BankRow => ({
  bank_id: first<Bank>(master.banks),
  bank_manager_name: '',
  sanction_loan_amount: '',
});

/** Required-field check with the web's wording (`handleSaveInlineEntry`). Empty = valid. */
export function missingFields(form: FormState): string[] {
  const missing: string[] = [];
  if (!form.companyName.trim()) missing.push('Company Name');
  if (!form.clientName.trim()) missing.push('Client Name');
  if (!form.productId) missing.push('Product');
  if (!form.firmId) missing.push('Firm');
  if (!form.salesMemberId) missing.push('Sales Member');
  if (!form.code.trim()) missing.push('Code');
  form.banks.forEach((b, i) => {
    const label = form.banks.length > 1 ? `Bank ${i + 1}` : 'Bank';
    if (!b.bank_id) missing.push(`${label} selection`);
    if (!b.bank_manager_name.trim()) missing.push(`${label} Manager Name`);
  });
  return missing;
}

export const missingMessage = (missing: string[]) =>
  `Please fill in required fields: ${missing.join(', ')}`;

/** The request body, built exactly as the web builds it. */
export function toPayload(form: FormState): FilePayload {
  return {
    company_name: form.companyName.trim(),
    gst_no: form.gstNo.trim().toUpperCase(),
    client_name: form.clientName.trim(),
    client_email: form.clientEmail.trim(),
    client_phone: form.clientPhone.trim(),
    product_id: Number(form.productId),
    firm_id: Number(form.firmId) || 1,
    sales_member_id: Number(form.salesMemberId),
    code: form.code.trim(),
    source: form.source.trim(),
    status: form.status,
    banks: form.banks.map((b) => ({
      bank_id: Number(b.bank_id),
      bank_manager_name: b.bank_manager_name.trim(),
      sanction_loan_amount: Number(b.sanction_loan_amount) || 0,
    })),
  };
}

/** Success message after create (web wording). */
export function createdMessage(ids: string[]): string {
  return ids.length > 1
    ? `Successfully created ${ids.length} individual file records: ${ids.join(', ')}`
    : `File "${ids[0]}" created successfully.`;
}
export const updatedMessage = (id: string) => `File "${id}" updated successfully.`;
export const deletedMessage = (id: string) => `File "${id}" deleted successfully.`;

/** File id as the web shows it: without hyphens. */
export const displayFileId = (id: string) => String(id).replace(/-/g, '');

/** The product code on a file's tile: the server's acronym ("BL"), else the product name's initials. */
export const productCode = (file: { product_acronym: string; product_name: string }): string =>
  file.product_acronym ||
  file.product_name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 3)
    .join('')
    .toUpperCase() ||
  'FL';
